"use client";

import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { useAnatomyStore } from "@/lib/store";
import { scenePicker } from "@/components/anatomy/picking";
import { gestureActions, useGestureStore } from "./gestureStore";

const HOVER_INTERVAL = 0.1; // seconds between hover raycasts (10 Hz)

/**
 * Applies gesture actions to the camera and selection. Rendered inside the canvas.
 * Rotation and zoom go through the orbit target, so they combine naturally with mouse control.
 */
export function GestureBridge() {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const ndc = useMemo(() => new THREE.Vector2(), []);
  const offset = useMemo(() => new THREE.Vector3(), []);
  const spherical = useMemo(() => new THREE.Spherical(), []);
  const hoverClock = useRef(0);
  const hovering = useRef(false);

  const pickAt = (p: { x: number; y: number }) => {
    ndc.set(p.x * 2 - 1, -(p.y * 2 - 1));
    raycaster.setFromCamera(ndc, camera);
    return scenePicker.pick?.(raycaster) ?? null;
  };

  useFrame((_, delta) => {
    const { status, cursor, gesture } = useGestureStore.getState();
    if (status !== "running" || !controls) {
      if (hovering.current) {
        useAnatomyStore.getState().hover(null);
        hovering.current = false;
      }
      return;
    }

    const a = gestureActions;
    if (a.rotateX || a.rotateY || a.zoom) {
      offset.copy(camera.position).sub(controls.target);
      spherical.setFromVector3(offset);
      spherical.theta -= a.rotateX;
      spherical.phi = THREE.MathUtils.clamp(spherical.phi - a.rotateY, 0.15, controls.maxPolarAngle);
      spherical.radius = THREE.MathUtils.clamp(spherical.radius * Math.exp(a.zoom), controls.minDistance, controls.maxDistance);
      offset.setFromSpherical(spherical);
      camera.position.copy(controls.target).add(offset);
      controls.update();
      a.rotateX = a.rotateY = a.zoom = 0;
    }

    if (a.select) {
      const id = pickAt(a.select);
      if (id) useAnatomyStore.getState().select(id); // pinching empty space never clears a selection
      a.select = null;
    }

    // Preview what a pinch would select.
    hoverClock.current += delta;
    if (hoverClock.current >= HOVER_INTERVAL) {
      hoverClock.current = 0;
      const id = cursor && (gesture === "neutral" || gesture === "pinch") ? pickAt(cursor) : null;
      useAnatomyStore.getState().hover(id);
      hovering.current = !!id;
    }
  });

  return null;
}
