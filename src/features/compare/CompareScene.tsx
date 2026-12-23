"use client";

import { Suspense, useEffect, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { AnatomyModel, releaseOthers } from "@/components/anatomy/AnatomyModel";
import { modelOf } from "@/lib/modelConfig";
import { prefersReducedMotion } from "@/lib/motion";
import { currentBody, useAnatomyStore } from "@/lib/store";
import type { AnatomyVariant } from "@/types/anatomy";
import type { Comparison } from "./content";

const ORDER: AnatomyVariant[] = ["female", "male"];
/** Half the vertical field of view. */
const HALF = THREE.MathUtils.degToRad(17.5);

const boxIn = (g: THREE.Object3D, ids: string[]) => {
  const box = new THREE.Box3();
  g.updateWorldMatrix(true, true);
  for (const id of ids) {
    const o = g.getObjectByName(id);
    if (o) box.union(new THREE.Box3().setFromObject(o));
  }
  return box;
};

/**
 * Both bodies at the same scale (their files are in metres, and neither group is ever scaled), seen by one
 * camera. For a topic, each body is moved so that its structures sit side by side, level with each other.
 */
function Bodies({ topic, ready }: { topic: Comparison; ready: Record<AnatomyVariant, boolean> }) {
  const groups = useRef<Record<string, THREE.Group | null>>({});
  const centres = useRef<Partial<Record<AnatomyVariant, number>>>({});
  const goal = useRef<{ at: Record<string, THREE.Vector3>; pos: THREE.Vector3 } | null>(null);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const all = ORDER.every((v) => ready[v]);

  useEffect(() => {
    if (!all || !controls) return;
    const local = ORDER.map((v) => {
      const g = groups.current[v]!;
      return boxIn(g, topic.show[v]).translate(g.position.clone().negate());
    });
    if (local.some((b) => b.isEmpty())) return;
    const sizes = local.map((b) => b.getSize(new THREE.Vector3()));
    const gap = Math.max(...sizes.map((s) => s.x)) * 0.12 + 0.02;
    const whole = topic.show.female.includes("skin") || topic.layer === "skeletal" && topic.show.female.length > 5;
    const at: Record<string, THREE.Vector3> = {};
    ORDER.forEach((v, i) => {
      const c = local[i].getCenter(new THREE.Vector3());
      const x = (i ? 1 : -1) * (sizes[i].x + gap) * 0.5;
      centres.current[v] = x;
      // Whole bodies stand on the same floor; single regions are lined up by their centres.
      at[v] = new THREE.Vector3(x - c.x, whole ? 0 : 1 - c.y, -c.z);
    });
    const width = sizes[0].x + sizes[1].x + gap * 2;
    const height = Math.max(...sizes.map((s) => s.y));
    const fit = Math.max(height / 2 / Math.tan(HALF), width / 2 / (Math.tan(HALF) * (size.width / size.height)));
    const target = new THREE.Vector3(0, whole ? height / 2 : 1, 0);
    const pos = target.clone().addScaledVector(new THREE.Vector3(...(topic.direction ?? [0, 0.03, 1])).normalize(), fit * 1.15 + Math.max(...sizes.map((s) => s.z)) / 2);
    goal.current = { at, pos };
    controls.target.copy(target);
    for (const v of ORDER) groups.current[v]!.position.copy(at[v]);
    if (prefersReducedMotion()) camera.position.copy(pos);
  }, [topic, all, controls, camera, size]);

  // Each name stays above its own body as the view turns.
  const v3 = useRef(new THREE.Vector3());
  useFrame(() => {
    for (const v of ORDER) {
      const label = document.getElementById(`hx-compare-${v}`);
      const x = centres.current[v];
      if (label && x !== undefined) label.style.left = `${THREE.MathUtils.clamp((v3.current.set(x, 1, 0).project(camera).x + 1) * 50, 8, 92)}%`;
    }
  });
  useFrame((_, dt) => {
    if (!goal.current) return;
    camera.position.lerp(goal.current.pos, 1 - Math.exp(-6 * dt));
    if (camera.position.distanceTo(goal.current.pos) < 0.004) goal.current = null; // the student has the camera
  });
  useEffect(() => {
    if (!controls) return;
    const stop = () => (goal.current = null);
    controls.addEventListener("start", stop);
    return () => controls.removeEventListener("start", stop);
  }, [controls]);

  return ORDER.map((v) => (
    <group key={v} ref={(g) => void (groups.current[v] = g)}>
      {modelOf(v) && (
        <Suspense fallback={null}>
          <AnatomyModel source={modelOf(v)!} body={v} />
        </Suspense>
      )}
    </group>
  ));
}

export default function CompareScene({ topic, ready }: { topic: Comparison; ready: Record<AnatomyVariant, boolean> }) {
  // Two bodies are in memory only while they are compared.
  useEffect(() => () => releaseOthers(modelOf(currentBody())!.url), []);
  return (
    <Canvas dpr={[1, 2]} camera={{ position: [0, 1, 4.5], fov: 35, near: 0.02, far: 60 }} onPointerMissed={() => useAnatomyStore.getState().select(null)}>
      <color attach="background" args={["#090c13"]} />
      <hemisphereLight args={["#e6ecf2", "#1a1612", 0.8]} />
      <directionalLight position={[1.6, 3.6, 2.8]} intensity={2.2} color="#fff6ec" />
      <directionalLight position={[-2.4, 1.8, 1.6]} intensity={0.7} color="#c9d8ea" />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={1.6} position={[0, 4, 2.5]} scale={[5, 2, 1]} color="#f4f1ec" />
        <Lightformer form="rect" intensity={0.6} position={[-4, 1.2, 0.5]} rotation-y={Math.PI / 2} scale={[4, 3, 1]} color="#b8cbe0" />
      </Environment>
      <Bodies topic={topic} ready={ready} />
      <OrbitControls makeDefault enableDamping dampingFactor={0.08} minDistance={0.2} maxDistance={9} />
    </Canvas>
  );
}
