"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CatmullRomCurve3, Color, Object3D, SphereGeometry, Vector3, type InstancedMesh, type Mesh, type MeshStandardMaterial } from "three";
import { SAC_COUNT, alveoliInflammation, sacFluid } from "../simulation/models";
import { DOT, StageDots, hash, useDrawn, useStageChange } from "./parts";

/** Centre and radius of each sac. The first five are the ones that fill (see models.ts). */
const SACS: [number, number, number, number][] = [
  [-0.72, -0.35, 0, 0.66],
  [0.62, -0.5, 0.05, 0.62],
  [-1.28, 0.6, -0.1, 0.6],
  [0.02, 0.42, -0.35, 0.6],
  [-0.62, 1.4, -0.1, 0.56],
  [1.12, 0.52, -0.05, 0.62],
  [0.55, 1.42, -0.05, 0.58],
];
const CAPILLARY = new CatmullRomCurve3([
  new Vector3(-2.1, -0.4, 0.15),
  new Vector3(-1.5, -1.05, 0.2),
  new Vector3(-0.55, -1.25, 0.22),
  new Vector3(0.45, -1.35, 0.22),
  new Vector3(1.35, -0.75, 0.2),
  new Vector3(1.95, 0.2, 0.15),
  new Vector3(2.1, 1, 0.1),
]);
const PATH = CAPILLARY.getSpacedPoints(120);
/** For each sac, the nearest point of the capillary: where its oxygen goes. */
const EXITS = SACS.map(([x, y, z]) => {
  const c = new Vector3(x, y, z);
  return PATH.reduce((best, p, i) => (p.distanceTo(c) < PATH[best].distanceTo(c) ? i : best), 0);
});

/** Fluid in one sac: a spherical cap with a flat surface, rebuilt when its level changes. */
function Fluid({ index }: { index: number }) {
  const [x, y, z, radius] = SACS[index];
  const cap = useRef<Mesh>(null);
  const top = useRef<Mesh>(null);
  useStageChange((s) => {
    const level = sacFluid(index, s);
    if (!cap.current || !top.current) return;
    cap.current.visible = top.current.visible = level > 0.02;
    if (level <= 0.02) return;
    const r = radius * 0.95;
    const height = -r + 2 * r * Math.min(level, 0.97);
    const theta = Math.acos(height / r);
    cap.current.geometry.dispose();
    cap.current.geometry = new SphereGeometry(r, 32, 18, 0, Math.PI * 2, theta, Math.PI - theta);
    top.current.position.y = height;
    top.current.scale.setScalar(Math.sqrt(r * r - height * height));
  });
  useEffect(() => {
    const mesh = cap.current;
    return () => mesh?.geometry.dispose();
  }, []);
  return (
    <group position={[x, y, z]}>
      <mesh ref={cap} visible={false}>
        <meshStandardMaterial color="#c9b06a" roughness={0.35} transparent opacity={0.86} />
      </mesh>
      <mesh ref={top} rotation-x={-Math.PI / 2} visible={false}>
        <circleGeometry args={[1, 32]} />
        <meshStandardMaterial color="#dcc685" roughness={0.3} side={2} />
      </mesh>
      {/* Immune cells in the fluid. */}
      <StageDots
        count={9}
        color="#f2efe6"
        place={(k, s, o) => {
          const level = sacFluid(index, s);
          const a = hash(k + index * 13) * Math.PI * 2;
          const d = hash(k + index * 29) * radius * 0.55;
          o.position.set(Math.cos(a) * d, -radius * 0.8 + level * radius * 1.5 * hash(k + index * 7), Math.abs(Math.sin(a) * d) + radius * 0.45);
          o.scale.setScalar(level > 0.1 ? 0.05 : 0);
        }}
      />
    </group>
  );
}

const OXYGEN = 84;
const CELLS = 34;
const DARK = new Color("#6d2030");
const BRIGHT = new Color("#e0453f");
const CALM = new Color("#e7b3a6");
const INFLAMED = new Color("#d9574d");
const dummy = new Object3D();
const tint = new Color();

export function Alveoli() {
  const oxygen = useRef<InstancedMesh>(null);
  const cells = useRef<InstancedMesh>(null);
  const walls = useRef<(MeshStandardMaterial | null)[]>([]);
  const time = useRef(0);
  const { stage, flow } = useDrawn();
  const setWall = useMemo(() => SACS.map((_, i) => (m: MeshStandardMaterial | null) => void (walls.current[i] = m)), []);

  useStageChange((s) => {
    walls.current.forEach((m, i) => m?.color.copy(CALM).lerp(INFLAMED, alveoliInflammation(s) * (i < 5 ? 1 : 0.35)));
  });

  useFrame((_, dt) => {
    if (flow.current) time.current += Math.min(dt, 0.1);
    const s = stage.current;
    const now = time.current;
    if (oxygen.current) {
      for (let i = 0; i < OXYGEN; i++) {
        const sac = i % SAC_COUNT;
        const [x, y, z, r] = SACS[sac];
        const p = (now * 0.22 + hash(i)) % 1;
        const to = PATH[EXITS[sac]];
        const sx = x + (hash(i + 50) - 0.5) * r;
        const sy = y + (hash(i + 80) - 0.2) * r * 0.8;
        dummy.position.set(sx + (to.x - sx) * p, sy + (to.y - sy) * p, z + 0.15 + (to.z - z) * p);
        // Fewer dots leave a sac as it fills.
        dummy.scale.setScalar(hash(i + 200) < 1 - sacFluid(sac, s) ? 0.036 * Math.sin(Math.PI * p) : 0);
        dummy.updateMatrix();
        oxygen.current.setMatrixAt(i, dummy.matrix);
      }
      oxygen.current.instanceMatrix.needsUpdate = true;
    }
    if (cells.current) {
      for (let i = 0; i < CELLS; i++) {
        const at = ((i / CELLS + now * 0.05) % 1) * (PATH.length - 1);
        const k = Math.floor(at);
        dummy.position.copy(PATH[k]).lerp(PATH[Math.min(PATH.length - 1, k + 1)], at - k);
        dummy.scale.set(0.1, 0.1, 0.06);
        dummy.updateMatrix();
        cells.current.setMatrixAt(i, dummy.matrix);
        // Each working sac already passed has added its share of oxygen.
        const gained = EXITS.reduce((sum, e, n) => sum + (at > e ? (1 - sacFluid(n, s)) / SAC_COUNT : 0), 0);
        cells.current.setColorAt(i, tint.copy(DARK).lerp(BRIGHT, gained));
      }
      cells.current.instanceMatrix.needsUpdate = true;
      if (cells.current.instanceColor) cells.current.instanceColor.needsUpdate = true;
    }
  });

  return (
    <>
      {SACS.map(([x, y, z, r], i) => (
        <group key={i} position={[x, y, z]}>
          {/* Only the far wall is drawn solid, so every sac looks cut open. */}
          <mesh>
            <sphereGeometry args={[r, 40, 28]} />
            <meshStandardMaterial ref={setWall[i]} color="#e7b3a6" roughness={0.7} side={1} />
          </mesh>
          <mesh>
            <sphereGeometry args={[r * 1.01, 32, 20]} />
            <meshStandardMaterial color="#ffd9cf" transparent opacity={0.09} depthWrite={false} />
          </mesh>
        </group>
      ))}
      {SACS.slice(0, 5).map((_, i) => (
        <Fluid key={i} index={i} />
      ))}
      <mesh position={[-0.02, 2.05, -0.35]}>
        <cylinderGeometry args={[0.26, 0.34, 0.75, 28, 1, true]} />
        <meshStandardMaterial color="#d9a598" roughness={0.75} side={2} />
      </mesh>
      <mesh>
        <tubeGeometry args={[CAPILLARY, 80, 0.17, 14]} />
        <meshStandardMaterial color="#d98a84" transparent opacity={0.34} depthWrite={false} roughness={0.4} />
      </mesh>
      <instancedMesh ref={cells} args={[DOT, undefined, CELLS]} frustumCulled={false}>
        <meshStandardMaterial roughness={0.5} />
      </instancedMesh>
      <instancedMesh ref={oxygen} args={[DOT, undefined, OXYGEN]} frustumCulled={false}>
        <meshStandardMaterial color="#bfeaf6" emissive="#4aa8c4" emissiveIntensity={0.5} />
      </instancedMesh>
    </>
  );
}
