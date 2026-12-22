"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { prefersReducedMotion } from "@/lib/motion";
import { useAnatomyStore } from "@/lib/store";

export const HOME_POSITION = new THREE.Vector3(0, 1.0, 3.6);
export const HOME_TARGET = new THREE.Vector3(0, 0.9, 0);

/** Highest command nonce already executed by any viewport (shared across page navigations). */
let handledNonce = 0;

/**
 * Turns store camera commands into smooth OrbitControls transitions.
 * Any user drag cancels an in-flight transition.
 * `cinematic` travels around the body instead of straight through it, and eases in as well as out.
 */
export function CameraController({ cinematic = false }: { cinematic?: boolean }) {
  const camera = useThree((s) => s.camera);
  const scene = useThree((s) => s.scene);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const goal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  /** Seconds since the current move began, and whether it answers a key or button directly. */
  const move = useRef({ age: 0, direct: false });
  const reduced = useMemo(() => prefersReducedMotion(), []);

  const { from, to, offset } = useMemo(() => ({ from: new THREE.Spherical(), to: new THREE.Spherical(), offset: new THREE.Vector3() }), []);

  useEffect(() => {
    if (!controls) return;
    const cancel = () => (goal.current = null);
    controls.addEventListener("start", cancel);
    return () => controls.removeEventListener("start", cancel);
  }, [controls]);

  useEffect(() => {
    if (!controls) return;
    const run = (cmd: NonNullable<ReturnType<typeof useAnatomyStore.getState>["cameraCommand"]>) => {
        handledNonce = Math.max(handledNonce, cmd.nonce);
        move.current = { age: 0, direct: cmd.type === "orbit" || cmd.type === "zoom" };
        const target = controls.target.clone();
        const offset = camera.position.clone().sub(target);
        const dist = offset.length();

        switch (cmd.type) {
          case "reset":
            goal.current = { pos: HOME_POSITION.clone(), target: HOME_TARGET.clone() };
            break;
          case "zoom": {
            const d = THREE.MathUtils.clamp(dist * cmd.factor, controls.minDistance, controls.maxDistance);
            goal.current = { pos: target.clone().add(offset.setLength(d)), target };
            break;
          }
          case "view": {
            const dir = { front: [0, 0, 1], back: [0, 0, -1], left: [1, 0, 0], right: [-1, 0, 0] }[cmd.view];
            const pos = target.clone().add(new THREE.Vector3(...(dir as [number, number, number])).multiplyScalar(dist));
            pos.y += dist * 0.08;
            goal.current = { pos, target };
            break;
          }
          case "orbit": {
            const sph = new THREE.Spherical().setFromVector3(offset);
            sph.theta += cmd.azimuth;
            sph.phi = THREE.MathUtils.clamp(sph.phi - (cmd.elevation ?? 0), 0.05, Math.PI * 0.9);
            goal.current = { pos: target.clone().add(offset.setFromSpherical(sph)), target };
            break;
          }
          case "focus": {
            const obj = scene.getObjectByName(cmd.organId);
            if (!obj) return;
            const box = new THREE.Box3().setFromObject(obj);
            const center = box.getCenter(new THREE.Vector3());
            const size = box.getSize(new THREE.Vector3()).length();
            const d = THREE.MathUtils.clamp(size * 2.2 + 0.25, controls.minDistance, controls.maxDistance);
            goal.current = { pos: center.clone().add(offset.setLength(d)), target: center };
            break;
          }
          case "frame": {
            const box = new THREE.Box3();
            for (const id of cmd.organIds) {
              const obj = scene.getObjectByName(id);
              if (obj) box.union(new THREE.Box3().setFromObject(obj));
            }
            if (box.isEmpty()) return;
            const center = box.getCenter(new THREE.Vector3());
            const size = box.getSize(new THREE.Vector3());
            // Fit the larger of height / (width adjusted for a wide viewport) in the 35° field of view.
            const extent = Math.max(size.y, size.x * 1.2, 0.15);
            const fit = (extent * 0.5) / Math.tan(THREE.MathUtils.degToRad(17.5));
            const d = THREE.MathUtils.clamp((fit * 1.55 + 0.12) * (cmd.zoom ?? 1), controls.minDistance, controls.maxDistance);
            const dir = cmd.direction ? new THREE.Vector3(...cmd.direction).normalize() : offset.normalize();
            // `lift` raises the subject on screen (fraction of the view height), leaving room for a bottom panel.
            if (cmd.lift) center.y -= cmd.lift * 2 * d * Math.tan(THREE.MathUtils.degToRad(17.5));
            goal.current = { pos: center.clone().addScaledVector(dir, d), target: center };
            break;
          }
        }
    };
    // A command sent before this viewport mounted (e.g. a deep link from the World Hub) runs once now.
    const pending = useAnatomyStore.getState().cameraCommand;
    if (pending && pending.nonce > handledNonce) run(pending);
    return useAnatomyStore.subscribe((s, prev) => {
      if (s.cameraCommand && s.cameraCommand !== prev.cameraCommand) run(s.cameraCommand);
    });
  }, [camera, scene, controls]);

  useFrame((_, delta) => {
    const g = goal.current;
    if (!g || !controls) return;
    if (!cinematic) {
      const t = 1 - Math.exp(-delta * 6);
      camera.position.lerp(g.pos, t);
      controls.target.lerp(g.target, t);
    } else {
      const m = move.current;
      m.age += delta;
      const rate = m.direct ? 7 : 3 * THREE.MathUtils.smoothstep(m.age, 0, 0.9);
      const t = reduced ? 1 : 1 - Math.exp(-Math.min(delta, 0.1) * rate);
      from.setFromVector3(offset.copy(camera.position).sub(controls.target));
      to.setFromVector3(offset.copy(g.pos).sub(g.target));
      const turn = THREE.MathUtils.euclideanModulo(to.theta - from.theta + Math.PI, Math.PI * 2) - Math.PI;
      from.set(from.radius + (to.radius - from.radius) * t, from.phi + (to.phi - from.phi) * t, from.theta + turn * t);
      controls.target.lerp(g.target, t);
      camera.position.setFromSpherical(from).add(controls.target);
    }
    controls.update();
    if (camera.position.distanceTo(g.pos) < 0.002 && controls.target.distanceTo(g.target) < 0.002) {
      goal.current = null;
    }
  });

  return null;
}
