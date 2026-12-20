"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { CameraControls } from "@react-three/drei";
import type { PerspectiveCamera } from "three";
import type { SimulationId } from "@/data/pathology";
import { prefersReducedMotion } from "@/lib/motion";
import { useLabStore } from "../labStore";
import { SPECS } from "../simulation/specs";
import { Alveoli } from "./AlveoliScene";
import { changedOffset, GAP, LabelOverlay, LabelProjector, place } from "./labels";
import { Lobules } from "./LobuleScene";
import { DrawnContext, type Drawn } from "./parts";
import { Airway, Artery, Stone } from "./tubes";

const SCENES: Record<SimulationId, () => React.ReactElement> = { artery: Artery, airway: Airway, alveoli: Alveoli, lobule: Lobules, stone: Stone };

/** One drawing. The stage is eased here, so the slider, a tour step and "play" all move it smoothly. */
function Specimen({ sim, healthy, position }: { sim: SimulationId; healthy: boolean; position: [number, number, number] }) {
  const stage = useRef(healthy ? 0 : useLabStore.getState().stage);
  const flow = useRef(true);
  const drawn = useMemo<Drawn>(() => ({ stage, flow }), []);
  useFrame((_, dt) => {
    const s = useLabStore.getState();
    flow.current = s.flow;
    const target = healthy ? 0 : s.stage;
    const gap = target - stage.current;
    stage.current = prefersReducedMotion() || Math.abs(gap) < 0.001 ? target : stage.current + gap * (1 - Math.exp(-Math.min(dt, 0.1) * 6));
  });
  const Draw = SCENES[sim];
  return (
    <group position={position}>
      <DrawnContext.Provider value={drawn}>
        <Draw />
      </DrawnContext.Provider>
    </group>
  );
}

/** Frames the drawing, moves in on a chosen label, and returns on reset. */
function Rig({ sim, both }: { sim: SimulationId; both: boolean }) {
  const controls = useRef<CameraControls>(null);
  const started = useRef(false);
  const camera = useThree((s) => s.camera);
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const annotation = useLabStore((s) => s.annotation);
  const resetKey = useLabStore((s) => s.resetKey);

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const spec = SPECS[sim];
    const row = spec.compare === "row";
    const w = both && row ? spec.size[0] * 2 + GAP : spec.size[0];
    const h = both && !row ? spec.size[1] * 2 + GAP : spec.size[1];
    const animate = started.current && !prefersReducedMotion();
    started.current = true;
    const half = Math.tan(((camera as PerspectiveCamera).fov * Math.PI) / 360);
    // Room is kept for the view switches above the drawing; on a phone they take two rows.
    const narrow = width < 560;
    const fit = Math.max((h * (narrow ? 1.7 : 1.36)) / 2 / half, (w * 1.14) / 2 / half / (width / Math.max(1, height)));
    const a = spec.annotations.find((x) => x.id === annotation);
    if (a) {
      const [px, py] = place(sim, a.at);
      const [ox, oy] = changedOffset(spec, both);
      void c.setLookAt(px + ox + 0.25, py + oy + 0.15, fit * 0.6, px + ox, py + oy, 0, animate);
    } else {
      const y = narrow ? fit * half * 0.22 : h * 0.07;
      if (sim === "lobule") void c.setLookAt(0, y - fit * 0.22, fit, 0, y, 0, animate);
      else void c.setLookAt(fit * 0.12, y + fit * 0.08, fit, 0, y, 0, animate);
    }
  }, [annotation, resetKey, sim, both, width, height, camera]);

  return <CameraControls ref={controls} makeDefault minDistance={2} maxDistance={45} minAzimuthAngle={-1.1} maxAzimuthAngle={1.1} minPolarAngle={0.5} maxPolarAngle={2.6} smoothTime={0.4} />;
}

/** The simplified mechanism drawing. Independent of the anatomical model: nothing here is a scan or a specimen. */
export default function MechanismCanvas({ sim }: { sim: SimulationId }) {
  const mode = useLabStore((s) => s.mode);
  const both = mode === "compare";
  const [x, y] = changedOffset(SPECS[sim], both);

  return (
    <>
      <Canvas dpr={[1, 1.75]} camera={{ fov: 32, position: [1, 0.8, 14], near: 0.1, far: 90 }} role="img" aria-label={SPECS[sim].describes}>
        <color attach="background" args={["#0b131d"]} />
        <hemisphereLight args={["#f2f5f8", "#8d8680", 1.9]} />
        <directionalLight position={[3, 4, 7]} intensity={1.7} color="#fff6ec" />
        <directionalLight position={[-5, -3, 5]} intensity={0.8} color="#d5e2ee" />
        {both && <Specimen sim={sim} healthy position={[-x, -y, 0]} />}
        {/* The same drawing eases between healthy and changed, so the difference can be watched. */}
        <Specimen key="main" sim={sim} healthy={mode === "healthy"} position={[x, y, 0]} />
        <Rig sim={sim} both={both} />
        <LabelProjector />
      </Canvas>
      <LabelOverlay sim={sim} />
    </>
  );
}
