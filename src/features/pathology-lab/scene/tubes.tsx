"use client";

import { useEffect, useMemo } from "react";
import { IcosahedronGeometry, Vector3 } from "three";
import {
  airwayLumen,
  airwayOpen,
  airwayParts,
  arteryClot,
  arteryFlow,
  arteryLumen,
  ramp,
  stonePosition,
  stoneRadius,
  ureterOpen,
  urinaryLumen,
  type Ring,
} from "../simulation/models";
import { DOT, SectionLayer, StageDots, TubeFlow, hash, useStageMesh } from "./parts";
import { LENGTH } from "./section";

const ring = (r: number): Ring => ({ r, c: 0 });

/** Where there is no plaque its surface tucks behind the artery lining, so only real plaque shows. */
const plaqueSurface = (t: number, s: number): Ring => {
  const l = arteryLumen(t, s);
  return { r: l.r + 0.018 * (1 - ramp(0, 0.04, 1 - l.r)), c: l.c };
};

export function Artery() {
  const clot = useStageMesh((s, m) => {
    const size = arteryClot(s);
    m.visible = size > 0.01;
    const l = arteryLumen(0.53, s);
    m.position.set(0.18, l.c, -0.12);
    m.scale.set(0.42 * size, l.r * 0.98 * size, l.r * 0.8 * size);
  });
  return (
    <>
      <SectionLayer inner={() => ring(1.13)} outer={() => ring(1.3)} color="#8f4a48" />
      <SectionLayer inner={() => ring(1)} outer={() => ring(1.13)} color="#c98a7e" />
      <SectionLayer inner={plaqueSurface} outer={() => ring(1.02)} color="#d9b36c" />
      {/* Cholesterol and cells within the plaque, on the cut face. */}
      <StageDots
        count={70}
        color="#f0dfae"
        place={(i, s, o) => {
          const t = 0.5 + (hash(i) - 0.5) * 0.44;
          const l = arteryLumen(t, s);
          const depth = l.c - l.r + 1;
          o.position.set((t - 0.5) * LENGTH, -1 + depth * (0.15 + 0.65 * hash(i + 90)), 0.005);
          o.scale.setScalar(Math.min(0.055, depth * 0.14) * (0.6 + hash(i + 40) * 0.6));
        }}
      />
      <mesh ref={clot} geometry={DOT} visible={false}>
        <meshStandardMaterial color="#5c1218" roughness={0.85} />
      </mesh>
      <TubeFlow lumen={arteryLumen} flow={arteryFlow} color="#c8403f" size={0.085} squash={0.5} count={130} />
    </>
  );
}

const muscleInner = (s: number) => 1.1 - 0.2 * airwayParts(s).tightening;
const muscleOuter = (s: number) => muscleInner(s) + 0.1 + 0.08 * airwayParts(s).tightening;
/** Tightened muscle bands pinch the tube slightly where they sit. */
const bands = (t: number, s: number) => 0.025 * airwayParts(s).tightening * Math.cos(t * Math.PI * 18);

export function Airway() {
  return (
    <>
      <SectionLayer inner={(t, s) => ring(muscleOuter(s) + bands(t, s))} outer={() => ring(1.45)} color="#5d4a52" />
      <SectionLayer
        inner={(t, s) => ring(muscleInner(s) + bands(t, s))}
        outer={(t, s) => ring(muscleOuter(s) + bands(t, s))}
        color="#9c4a46"
        changed="#b23f3a"
        mix={(s) => airwayParts(s).tightening}
      />
      <SectionLayer
        inner={(t, s) => ring(airwayLumen(s) + bands(t, s))}
        outer={(t, s) => ring(muscleInner(s) + bands(t, s))}
        color="#d7a49b"
        changed="#dd6258"
        mix={(s) => airwayParts(s).swelling}
      />
      <StageDots
        count={34}
        color="#b9c7a0"
        opacity={0.92}
        place={(i, s, o) => {
          const { mucus } = airwayParts(s);
          const up = i % 4 === 0 ? 1 : -1;
          o.position.set((hash(i) * 0.84 - 0.42) * LENGTH, up * (airwayLumen(s) - 0.03), -0.12 - hash(i + 9) * 0.25);
          o.scale.set(0.2 * mucus * (0.6 + hash(i + 5)), 0.11 * mucus, 0.16 * mucus);
        }}
      />
      <TubeFlow lumen={(_, s) => ring(airwayOpen(s))} flow={(s) => airwayOpen(s) ** 4} color="#a9dcea" size={0.04} count={120} breathe base={0.22} />
    </>
  );
}

const wallOuter = (t: number, s: number): Ring => ring(urinaryLumen(t, s).r + 0.1);

/** Drawn from left to right like the other tubes, then turned a quarter to run downwards. */
export function Stone() {
  const geometry = useMemo(() => {
    const g = new IcosahedronGeometry(1, 2);
    const p = g.getAttribute("position");
    const v = new Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      v.multiplyScalar(0.86 + 0.14 * Math.abs(Math.sin(v.x * 5.1) * Math.cos(v.y * 4.3 + v.z * 3.7)));
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const stone = useStageMesh((s, m) => {
    const r = stoneRadius(s);
    m.visible = r > 0.01;
    m.position.set((stonePosition(s) - 0.5) * LENGTH, 0, 0);
    m.scale.setScalar(Math.max(r, 0.001));
    m.rotation.set(0.4, 0.3 + stonePosition(s) * 4, 0.2);
  });
  return (
    <group rotation-z={-Math.PI / 2}>
      <SectionLayer inner={wallOuter} outer={(t, s) => ring(wallOuter(t, s).r + 0.02 + 0.62 * (1 - ramp(0.2, 0.44, t)))} color="#8a3f3a" />
      <SectionLayer inner={urinaryLumen} outer={wallOuter} color="#d9a78f" />
      <StageDots
        count={46}
        color="#efe2b4"
        place={(i, s, o) => {
          const t = 0.1 + hash(i) * 0.26;
          const a = hash(i + 33) * Math.PI;
          const d = urinaryLumen(t, s).r * 0.8 * hash(i + 66);
          o.position.set((t - 0.5) * LENGTH, Math.cos(a) * d, -Math.sin(a) * d);
          // Crystals appear first, then thin out as they join the growing stone.
          o.scale.setScalar(0.04 * ramp(0.03, 0.16, s) * (1 - 0.75 * ramp(0.25, 0.6, s)) * (0.5 + hash(i + 12)));
        }}
      />
      <mesh ref={stone} geometry={geometry} visible={false}>
        <meshStandardMaterial color="#a88654" roughness={0.9} flatShading />
      </mesh>
      <TubeFlow lumen={urinaryLumen} flow={(s) => ureterOpen(s) * 0.12} color="#e6cf6a" size={0.034} count={150} base={0.5} />
    </group>
  );
}
