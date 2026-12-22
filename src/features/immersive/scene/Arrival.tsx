"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { HOME_POSITION, HOME_TARGET } from "@/components/anatomy/CameraController";
import { prefersReducedMotion } from "@/lib/motion";
import { useImmersiveStore } from "../immersiveStore";

const SECONDS = 6;
const HEART = new THREE.Vector3(0.01, 1.27, 0);
const ease = (t: number) => t * t * t * (t * (6 * t - 15) + 10);

/**
 * The way in: the camera starts beside the heart, behind the body, and travels out and around
 * until the whole figure stands in front of the student. Any input ends it at once.
 */
export function Arrival() {
  const camera = useThree((s) => s.camera);
  const scene = useThree((s) => s.scene);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const t = useRef(0);
  const { home, at } = useMemo(() => ({ home: new THREE.Spherical().setFromVector3(HOME_POSITION.clone().sub(HOME_TARGET)), at: new THREE.Spherical() }), []);

  useEffect(() => {
    const end = () => useImmersiveStore.getState().arriving && t.current > 0 && useImmersiveStore.getState().set({ arriving: false });
    const key = (e: KeyboardEvent) => !["Shift", "Control", "Alt", "Meta"].includes(e.key) && end();
    window.addEventListener("pointerdown", end);
    window.addEventListener("wheel", end, { passive: true });
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointerdown", end);
      window.removeEventListener("wheel", end);
      window.removeEventListener("keydown", key);
    };
  }, []);

  useFrame((_, dt) => {
    if (!controls || !useImmersiveStore.getState().arriving || !scene.getObjectByName("skin")) return;
    t.current = reduced ? SECONDS : Math.min(SECONDS, t.current + Math.min(dt, 0.1));
    const k = ease(t.current / SECONDS);
    at.set(THREE.MathUtils.lerp(0.5, home.radius, k), THREE.MathUtils.lerp(1.35, home.phi, k), home.theta + (1 - k) * 2.5);
    controls.target.lerpVectors(HEART, HOME_TARGET, k);
    camera.position.setFromSpherical(at).add(controls.target);
    controls.update();
    if (k >= 1) useImmersiveStore.getState().set({ arriving: false });
  });
  return null;
}
