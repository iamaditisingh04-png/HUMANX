import * as THREE from "three";

export const CHAMBERS = ["right-atrium", "left-atrium", "right-ventricle", "left-ventricle"] as const;
export type Chamber = (typeof CHAMBERS)[number];

export interface ChamberInfo {
  /** Object-space centroid of each chamber (null if none was found). */
  centers: Record<Chamber, THREE.Vector3 | null>;
  /** Vertices assigned to each chamber. */
  counts: Record<Chamber, number>;
  box: THREE.Box3;
}

/**
 * The exported heart is one mesh merged from four Z-Anatomy objects (right/left atrium,
 * right/left ventricle). Their surfaces don't share vertices, so the chambers survive as
 * separate connected pieces of the mesh. This finds those pieces and assigns each to the
 * nearest expected chamber position (atria superior-posterior, ventricles inferior-anterior;
 * +x is the body's left, +z anterior), then writes two vertex attributes used by the tissue
 * shader: the chamber id and the chamber centre each vertex contracts towards.
 * Runs once per geometry; the result is cached on geometry.userData.
 */
export function prepareHeartChambers(geometry: THREE.BufferGeometry): ChamberInfo | null {
  const cached = geometry.userData.hxChambers as ChamberInfo | undefined;
  if (cached) return cached;
  const pos = geometry.getAttribute("position") as THREE.BufferAttribute | undefined;
  const index = geometry.getIndex();
  if (!pos || !index) return null;
  const n = pos.count;

  // Union-find over triangle edges → connected components.
  const parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;
  const find = (a: number): number => {
    while (parent[a] !== a) {
      parent[a] = parent[parent[a]];
      a = parent[a];
    }
    return a;
  };
  const unite = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[ra] = rb;
  };
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    unite(a, index.getX(i + 1));
    unite(a, index.getX(i + 2));
  }

  // Centroid of every component.
  const sums = new Map<number, { x: number; y: number; z: number; n: number }>();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    const s = sums.get(r) ?? { x: 0, y: 0, z: 0, n: 0 };
    s.x += pos.getX(i);
    s.y += pos.getY(i);
    s.z += pos.getZ(i);
    s.n++;
    sums.set(r, s);
  }

  geometry.computeBoundingBox();
  const box = geometry.boundingBox!.clone();
  const c = box.getCenter(new THREE.Vector3());
  const sz = box.getSize(new THREE.Vector3());
  // Expected chamber positions within the heart's bounding box (schematic anatomical layout).
  const seeds: Record<Chamber, THREE.Vector3> = {
    "right-atrium": new THREE.Vector3(c.x - 0.32 * sz.x, c.y + 0.12 * sz.y, c.z - 0.05 * sz.z),
    "left-atrium": new THREE.Vector3(c.x + 0.08 * sz.x, c.y + 0.25 * sz.y, c.z - 0.3 * sz.z),
    "right-ventricle": new THREE.Vector3(c.x - 0.12 * sz.x, c.y - 0.12 * sz.y, c.z + 0.28 * sz.z),
    "left-ventricle": new THREE.Vector3(c.x + 0.25 * sz.x, c.y - 0.2 * sz.y, c.z + 0.02 * sz.z),
  };

  const assign = new Map<number, number>(); // component root → chamber index
  const acc = CHAMBERS.map(() => ({ v: new THREE.Vector3(), n: 0 }));
  const p = new THREE.Vector3();
  for (const [root, s] of sums) {
    p.set(s.x / s.n, s.y / s.n, s.z / s.n);
    let best = 0;
    let bestD = Infinity;
    CHAMBERS.forEach((ch, i) => {
      const d = p.distanceToSquared(seeds[ch]);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    assign.set(root, best);
    acc[best].v.addScaledVector(p, s.n);
    acc[best].n += s.n;
  }
  const centers = Object.fromEntries(CHAMBERS.map((ch, i) => [ch, acc[i].n ? acc[i].v.clone().divideScalar(acc[i].n) : null])) as ChamberInfo["centers"];
  const counts = Object.fromEntries(CHAMBERS.map((ch, i) => [ch, acc[i].n])) as ChamberInfo["counts"];

  // The ventricles contract as one unit around their shared centre, shortening towards the base
  // (the atrioventricular plane); the atria contract together towards their shared centre.
  // Using shared pivots keeps the septum and the chamber walls together instead of opening seams.
  const group = (a: number, b: number) => {
    const v = new THREE.Vector3();
    const k = acc[a].n + acc[b].n;
    if (!k) return null;
    return v.addScaledVector(acc[a].v, 1).addScaledVector(acc[b].v, 1).divideScalar(k);
  };
  const atrialCenter = group(0, 1) ?? c;
  const ventricularCenter = group(2, 3) ?? c;
  let baseY = -Infinity;
  for (let i = 0; i < n; i++) {
    const k = assign.get(find(i)) ?? -1;
    if (k >= 2) baseY = Math.max(baseY, pos.getY(i));
  }
  if (!Number.isFinite(baseY)) baseY = box.max.y;

  const region = new Float32Array(n);
  const pivot = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = assign.get(find(i)) ?? -1;
    if (k < 0) continue;
    region[i] = k + 1;
    const ventricle = k >= 2;
    pivot[i * 3] = ventricle ? ventricularCenter.x : atrialCenter.x;
    pivot[i * 3 + 1] = ventricle ? baseY : atrialCenter.y;
    pivot[i * 3 + 2] = ventricle ? ventricularCenter.z : atrialCenter.z;
  }
  geometry.setAttribute("aHxRegion", new THREE.BufferAttribute(region, 1));
  geometry.setAttribute("aHxPivot", new THREE.BufferAttribute(pivot, 3));

  const info: ChamberInfo = { centers, counts, box };
  geometry.userData.hxChambers = info;
  return info;
}
