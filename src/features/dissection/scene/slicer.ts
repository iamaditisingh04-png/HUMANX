import * as THREE from "three";
import { presetFor } from "@/components/anatomy/materials";
import { ORGANS } from "@/data/organs";
import type { Axis } from "../labStore";

/**
 * True cross-sections. Every triangle that crosses the plane contributes one oriented segment;
 * the filled section is found row by row from the winding number of those segments, so nested
 * and overlapping parts (heart chambers, lung lobes) resolve correctly and hollow organs show
 * their lumen. The result is the model's own geometry at that plane, not a camera trick.
 */
export interface AxisFrame {
  /** Component index of the plane normal. */
  n: 0 | 1 | 2;
  /** Image right and image up, in world space. */
  u: THREE.Vector3;
  v: THREE.Vector3;
}

/** Standard display conventions: axial seen from below (body's right on the image's left, front up). */
export const FRAMES: Record<Axis, AxisFrame> = {
  axial: { n: 1, u: new THREE.Vector3(1, 0, 0), v: new THREE.Vector3(0, 0, 1) },
  coronal: { n: 2, u: new THREE.Vector3(1, 0, 0), v: new THREE.Vector3(0, 1, 0) },
  sagittal: { n: 0, u: new THREE.Vector3(0, 0, -1), v: new THREE.Vector3(0, 1, 0) },
};

/** World metres per section pixel. */
const PIXEL = 0.00125;
const MARGIN = 0.012;

export interface SliceMesh {
  id: string;
  /** Vertex positions in world space at the anatomical (unexploded) position. */
  pos: Float32Array;
  index: ArrayLike<number>;
  min: [number, number, number];
  max: [number, number, number];
  color: [number, number, number];
  /** Open surface (skin): drawn as an outline, because it has no inside to fill. */
  outline: boolean;
}

export interface Section {
  axis: Axis;
  position: number;
  width: number;
  height: number;
  /** World extents of the image along u and v. */
  u0: number;
  v0: number;
  /** RGBA, row 0 at the bottom. */
  pixels: Uint8Array<ArrayBuffer>;
  /** Index + 1 into `ids` per pixel; 0 = nothing modelled here. */
  owner: Uint8Array<ArrayBuffer>;
  ids: string[];
  /** Area per structure in cm². */
  area: Record<string, number>;
  /** Rows where the source surface has a hairline gap, for diagnostics. */
  openRows: number;
}

/** Base (anatomical) position of a structure, recorded once before anything may move it. */
export function basePosition(obj: THREE.Object3D): THREE.Vector3 {
  return (obj.userData.hxBasePos ??= obj.position.clone()) as THREE.Vector3;
}

const cache = new WeakMap<THREE.BufferGeometry, SliceMesh>();

export function sliceMesh(id: string, mesh: THREE.Mesh): SliceMesh {
  const hit = cache.get(mesh.geometry);
  if (hit) return hit;
  const attr = mesh.geometry.getAttribute("position");
  const local = new THREE.Matrix4().compose(basePosition(mesh), mesh.quaternion, mesh.scale);
  const world = mesh.parent ? new THREE.Matrix4().multiplyMatrices(mesh.parent.matrixWorld, local) : local;
  const pos = new Float32Array(attr.count * 3);
  const p = new THREE.Vector3();
  const box = new THREE.Box3();
  for (let i = 0; i < attr.count; i++) {
    p.fromBufferAttribute(attr, i).applyMatrix4(world);
    pos[i * 3] = p.x;
    pos[i * 3 + 1] = p.y;
    pos[i * 3 + 2] = p.z;
    box.expandByPoint(p);
  }
  const index = mesh.geometry.index?.array ?? Uint32Array.from({ length: attr.count }, (_, i) => i);
  const c = new THREE.Color(presetFor(id, ORGANS[id]?.system).color).getHex(THREE.SRGBColorSpace);
  const out: SliceMesh = {
    id,
    pos,
    index,
    min: box.min.toArray(),
    max: box.max.toArray(),
    color: [(c >> 16) & 255, (c >> 8) & 255, c & 255],
    outline: ORGANS[id]?.system === "integumentary",
  };
  cache.set(mesh.geometry, out);
  return out;
}

/** Range the plane can travel along an axis. */
export function axisRange(meshes: SliceMesh[], axis: Axis): [number, number] {
  const n = FRAMES[axis].n;
  return meshes.reduce<[number, number]>((r, m) => [Math.min(r[0], m.min[n]), Math.max(r[1], m.max[n])], [Infinity, -Infinity]);
}

/** Cuts `visible` meshes at `position`. `all` fixes the image extent so it doesn't jump as the plane moves. */
export function cutSection(all: SliceMesh[], visible: SliceMesh[], axis: Axis, position: number): Section {
  const { n, u, v } = FRAMES[axis];
  const ua = u.x ? 0 : 2;
  const us = u.x + u.z;
  const va = v.y ? 1 : 2;
  const spanOf = (a: number, s: number) => {
    const lo = Math.min(...all.map((m) => m.min[a]));
    const hi = Math.max(...all.map((m) => m.max[a]));
    return s > 0 ? [lo - MARGIN, hi + MARGIN] : [-hi - MARGIN, -lo + MARGIN];
  };
  const [u0, u1] = spanOf(ua, us);
  const [v0, v1] = spanOf(va, 1);
  const width = Math.ceil((u1 - u0) / PIXEL);
  const height = Math.ceil((v1 - v0) / PIXEL);
  const pixels = new Uint8Array(width * height * 4);
  const owner = new Uint8Array(width * height);
  const ids: string[] = [];
  const area: Record<string, number> = {};
  let openRows = 0;

  // The outline goes first so organs are painted over it.
  const order = [...visible].sort((a, b) => Number(b.outline) - Number(a.outline));
  for (const m of order) {
    if (position <= m.min[n] || position >= m.max[n]) continue;
    const { pos, index } = m;
    const rows: number[][] = [];
    const tag = ids.length + 1;
    let count = 0;
    const put = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= width || y >= height) return;
      const i = y * width + x;
      if (owner[i] !== tag) count++;
      owner[i] = tag;
    };

    for (let t = 0; t < index.length; t += 3) {
      const a = index[t] * 3;
      const b = index[t + 1] * 3;
      const c = index[t + 2] * 3;
      const sa = pos[a + n] >= position;
      const sb = pos[b + n] >= position;
      const sc = pos[c + n] >= position;
      if (sa === sb && sb === sc) continue;
      // Entry (below → above) and exit points, in triangle order: keeps the segment oriented.
      let px = 0, py = 0, qx = 0, qy = 0;
      for (let e = 0; e < 3; e++) {
        const i = e === 0 ? a : e === 1 ? b : c;
        const j = e === 0 ? b : e === 1 ? c : a;
        const si = e === 0 ? sa : e === 1 ? sb : sc;
        const sj = e === 0 ? sb : e === 1 ? sc : sa;
        if (si === sj) continue;
        const k = (position - pos[i + n]) / (pos[j + n] - pos[i + n]);
        const x = ((pos[i + ua] + (pos[j + ua] - pos[i + ua]) * k) * us - u0) / PIXEL;
        const y = (pos[i + va] + (pos[j + va] - pos[i + va]) * k - v0) / PIXEL;
        if (si) {
          qx = x;
          qy = y;
        } else {
          px = x;
          py = y;
        }
      }
      if (m.outline) {
        const steps = Math.max(1, Math.ceil(Math.max(Math.abs(qx - px), Math.abs(qy - py))));
        for (let i = 0; i <= steps; i++) {
          const x = Math.round(px + ((qx - px) * i) / steps);
          const y = Math.round(py + ((qy - py) * i) / steps);
          put(x, y);
          put(x + 1, y);
          put(x, y + 1);
        }
        continue;
      }
      // Pixel-centre rows crossed by the segment.
      const up = qy > py;
      const lo = Math.max(0, Math.ceil((up ? py : qy) - 0.5));
      const hi = Math.min(height - 1, Math.ceil((up ? qy : py) - 0.5) - 1);
      for (let r = lo; r <= hi; r++) {
        const x = px + ((r + 0.5 - py) / (qy - py)) * (qx - px);
        (rows[r] ??= []).push(x, up ? 1 : -1);
      }
    }

    // Filled spans per row: where the winding number is not zero. null = surface gap on that row.
    const spans = rows.map((row) => {
      const hits: [number, number][] = [];
      for (let i = 0; i < row.length; i += 2) hits.push([row[i], row[i + 1]]);
      hits.sort((a, b) => a[0] - b[0]);
      if (hits.reduce((sum, hit) => sum + hit[1], 0) !== 0) return null;
      const out: [number, number][] = [];
      let w = 0;
      for (let i = 0; i < hits.length - 1; i++) {
        w += hits[i][1];
        if (w !== 0) out.push([Math.max(0, Math.ceil(hits[i][0] - 0.5)), Math.ceil(hits[i + 1][0] - 0.5)]);
      }
      return out;
    });
    spans.forEach((own, r) => {
      // Hairline gaps in the source mesh are bridged from an adjacent row (1-2 px, under 3 mm);
      // anything larger stays empty rather than being guessed.
      const row = own ?? spans[r - 1] ?? spans[r + 1] ?? spans[r - 2] ?? spans[r + 2];
      if (!own) openRows++;
      row?.forEach(([from, to]) => {
        for (let x = from; x < to; x++) put(x, r);
      });
    });

    if (count) {
      ids.push(m.id);
      area[m.id] = count * PIXEL * PIXEL * 1e4;
    }
  }

  // Colour, with a darker line wherever two structures (or a structure and empty space) meet.
  const tint = ids.map((id) => visible.find((m) => m.id === id)!.color);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const o = owner[i];
      if (!o) continue;
      const edge = owner[i + 1] !== o || owner[i - 1] !== o || owner[i + width] !== o || owner[i - width] !== o;
      const k = edge ? 0.55 : 1;
      const c = tint[o - 1];
      pixels[i * 4] = c[0] * k;
      pixels[i * 4 + 1] = c[1] * k;
      pixels[i * 4 + 2] = c[2] * k;
      pixels[i * 4 + 3] = 255;
    }
  }
  return { axis, position, width, height, u0, v0, pixels, owner, ids, area, openRows };
}

/** Physical size of a section image in metres. */
export const sectionSize = (s: Section): [number, number] => [s.width * PIXEL, s.height * PIXEL];

/** Structure at a world point on the section, or null. */
export function structureAt(s: Section, point: THREE.Vector3): string | null {
  const { u, v } = FRAMES[s.axis];
  const x = Math.floor((point.dot(u) - s.u0) / PIXEL);
  const y = Math.floor((point.dot(v) - s.v0) / PIXEL);
  return structureAtPixel(s, x, y);
}

export function structureAtPixel(s: Section, x: number, y: number): string | null {
  if (x < 0 || y < 0 || x >= s.width || y >= s.height) return null;
  const o = s.owner[y * s.width + x];
  return o ? s.ids[o - 1] : null;
}
