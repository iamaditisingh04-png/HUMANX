"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, Object3D, type InstancedMesh, type MeshStandardMaterial } from "three";
import { lobuleScale, lobuleTissue, ramp, veinOffset } from "../simulation/models";
import { DOT, StageDots, hash, useDrawn, useStageChange, useStageMesh } from "./parts";

const SIXTH = Math.PI / 3;
/** One lobule in the middle, six around it. */
const CENTRES: [number, number][] = [[0, 0], ...Array.from({ length: 6 }, (_, i): [number, number] => [Math.cos(i * SIXTH) * Math.sqrt(3), Math.sin(i * SIXTH) * Math.sqrt(3)])];
const CORNERS = Array.from({ length: 6 }, (_, i) => (i + 0.5) * SIXTH);
/** Portal vessels sit where lobules meet. */
const PORTAL = (() => {
  const seen = new Map<string, [number, number]>();
  for (const [x, y] of CENTRES)
    for (const a of CORNERS) {
      const p: [number, number] = [x + Math.cos(a), y + Math.sin(a)];
      seen.set(`${p[0].toFixed(2)},${p[1].toFixed(2)}`, p);
    }
  return [...seen.values()];
})();

/** Edge of lobule `i` in direction `a`: a hexagon that rounds into a nodule of equal area, scaled by the model. */
function edge(i: number, a: number, s: number) {
  const toFlat = ((((a + SIXTH / 2) % SIXTH) + SIXTH) % SIXTH) - SIXTH / 2;
  const hexagon = Math.cos(SIXTH / 2) / Math.cos(toFlat);
  const rounded = ramp(0.15, 0.9, s);
  return (hexagon * (1 - rounded) + 0.909 * rounded) * lobuleScale(i, s) * 0.985;
}
const domeHeight = (s: number) => 0.2 * ramp(0.4, 1, s);

const RINGS = 6;
const SPOKES = 60;

function Lobule({ index }: { index: number }) {
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array((RINGS + 1) * SPOKES * 3), 3));
    const faces: number[] = [];
    for (let r = 0; r < RINGS; r++)
      for (let k = 0; k < SPOKES; k++) {
        const a = r * SPOKES + k;
        const b = r * SPOKES + ((k + 1) % SPOKES);
        faces.push(a, a + SPOKES, b, b, a + SPOKES, b + SPOKES);
      }
    g.setIndex(faces);
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useStageChange((s) => {
    const pos = geometry.getAttribute("position") as BufferAttribute;
    for (let r = 0; r <= RINGS; r++)
      for (let k = 0; k < SPOKES; k++) {
        const a = (k / SPOKES) * Math.PI * 2;
        const part = r / RINGS;
        const d = part * edge(index, a, s);
        pos.setXYZ(r * SPOKES + k, Math.cos(a) * d, Math.sin(a) * d, r === RINGS ? 0 : 0.06 + domeHeight(s) * (1 - part * part));
      }
    pos.needsUpdate = true;
    geometry.computeVertexNormals();
  });
  const vein = useStageMesh((s, m) => {
    const [x, y] = veinOffset(index, s);
    m.position.set(x, y, 0.1 + domeHeight(s) * 0.8);
    m.scale.setScalar(1 - 0.35 * ramp(0.5, 1, s));
  });
  return (
    <group position={[...CENTRES[index], 0]}>
      <mesh geometry={geometry} frustumCulled={false}>
        <meshStandardMaterial color="#7d3a30" roughness={0.8} side={2} />
      </mesh>
      <mesh ref={vein} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.12, 0.12, 0.1, 24]} />
        <meshStandardMaterial color="#33415f" roughness={0.5} />
      </mesh>
    </group>
  );
}

const PLATES = 18;
const PER_PLATE = 5;
const CELL = new BoxGeometry(1, 1, 1);
const SEPTUM = new Color("#b98577");
const SCAR = new Color("#d8cdb6");
const BLOOD = 168;
const dummy = new Object3D();

export function Lobules() {
  const blood = useRef<InstancedMesh>(null);
  const scar = useRef<MeshStandardMaterial>(null);
  const { stage, flow } = useDrawn();
  const drops = useMemo(() => Array.from({ length: BLOOD }, (_, i) => ({ t: hash(i), lobule: i % 7, corner: CORNERS[Math.floor(i / 7) % 6], side: (hash(i + 70) - 0.5) * 0.34 })), []);

  useStageChange((s) => scar.current?.color.copy(SEPTUM).lerp(SCAR, ramp(0.05, 0.5, s)));

  useFrame((_, dt) => {
    const mesh = blood.current;
    if (!mesh) return;
    const s = stage.current;
    // Illustrative: blood slows as working tissue, and the channels through it, are lost.
    const speed = 0.26 * lobuleTissue(s) ** 3;
    drops.forEach((p, i) => {
      if (flow.current) p.t = (p.t + speed * Math.min(dt, 0.1) * (0.7 + hash(i + 5) * 0.6)) % 1;
      const a = p.corner + p.side * p.t;
      const part = 1 - p.t * 0.86;
      const d = part * edge(p.lobule, a, s);
      const [vx, vy] = veinOffset(p.lobule, s);
      dummy.position.set(CENTRES[p.lobule][0] + Math.cos(a) * d + vx * p.t, CENTRES[p.lobule][1] + Math.sin(a) * d + vy * p.t, 0.2 + domeHeight(s) * (1 - part * part));
      dummy.scale.setScalar(0.034);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <mesh position-z={-0.06}>
        <circleGeometry args={[2.72, 64]} />
        <meshStandardMaterial ref={scar} color="#b98577" roughness={0.95} />
      </mesh>
      {CENTRES.map((_, i) => (
        <Lobule key={i} index={i} />
      ))}
      <StageDots
        geometry={CELL}
        count={7 * PLATES * PER_PLATE}
        color="#b9604c"
        place={(i, s, o) => {
          const lobule = Math.floor(i / (PLATES * PER_PLATE));
          const k = i % (PLATES * PER_PLATE);
          const step = k % PER_PLATE;
          const disorder = ramp(0.35, 1, s);
          const a = (Math.floor(k / PER_PLATE) / PLATES) * Math.PI * 2 + (hash(i) - 0.5) * 0.9 * disorder;
          const part = 0.24 + (step / (PER_PLATE - 1)) * 0.66 + (hash(i + 900) - 0.5) * 0.14 * disorder;
          const d = part * edge(lobule, a, s);
          const size = lobuleScale(lobule, s);
          o.position.set(CENTRES[lobule][0] + Math.cos(a) * d, CENTRES[lobule][1] + Math.sin(a) * d, 0.09 + domeHeight(s) * (1 - part * part));
          o.rotation.set(0, 0, a + (hash(i + 400) - 0.5) * 2 * disorder);
          o.scale.set(0.125 * size, (0.06 + step * 0.026) * size, 0.07);
        }}
      />
      {(["#c8403f", "#4866a8", "#7fa06a"] as const).map((color, k) => (
        <StageDots
          key={color}
          count={PORTAL.length}
          color={color}
          place={(i, s, o) => {
            const a = (k / 3) * Math.PI * 2 + 0.5;
            o.position.set(PORTAL[i][0] + Math.cos(a) * 0.07, PORTAL[i][1] + Math.sin(a) * 0.07, 0.14);
            // The portal vein (blue) widens as pressure builds behind the scar.
            o.scale.setScalar(k === 1 ? 0.062 * (1 + 0.5 * ramp(0.6, 1, s)) : 0.042);
          }}
        />
      ))}
      <instancedMesh ref={blood} args={[DOT, undefined, BLOOD]} frustumCulled={false}>
        <meshStandardMaterial color="#e2605a" emissive="#7a1a1a" emissiveIntensity={0.35} />
      </instancedMesh>
    </>
  );
}
