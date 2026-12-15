"use client";

import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { useAnatomyStore } from "@/lib/store";
import { TOUR_CHAPTERS } from "./chapters";
import { tourScroll, useTourStore } from "./tourState";

interface Keyframe {
  target: THREE.Vector3;
  dir: THREE.Vector3;
  dist: number;
}

// Distance that fits 1 m of height in a 35° vertical field of view: 0.5 / tan(17.5°), plus margin.
const FOV_FIT = (0.5 / Math.tan(THREE.MathUtils.degToRad(17.5))) * 1.12;

/**
 * Drives the camera from scroll progress. Rendered inside the canvas.
 * - Chapters dwell (camera holds) while the reader is mid-section and move between sections.
 * - Direction is interpolated around the target, so the camera orbits rather than cutting through the body.
 * - A manual orbit pauses the rig until the next scroll.
 * - Reduced motion: the camera jumps straight to the current chapter.
 */
export function ScrollCameraRig() {
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const loadedIds = useAnatomyStore((s) => s.loadedIds);

  // Keyframes from the actual geometry; recomputed when a (different) model finishes loading.
  const keyframes = useMemo<Keyframe[] | null>(() => {
    if (!loadedIds.length) return null;
    const box = new THREE.Box3();
    const whole = new THREE.Box3();
    for (const id of loadedIds) {
      const obj = scene.getObjectByName(id);
      if (obj) whole.union(new THREE.Box3().setFromObject(obj));
    }
    if (whole.isEmpty()) return null;
    return TOUR_CHAPTERS.map((ch) => {
      box.makeEmpty();
      for (const id of ch.focus) {
        const obj = scene.getObjectByName(id);
        if (obj) box.union(new THREE.Box3().setFromObject(obj));
      }
      const frame = box.isEmpty() ? whole : box;
      const size = frame.getSize(new THREE.Vector3());
      const extent = Math.max(size.y, size.x * 1.4, 0.18);
      return {
        target: frame.getCenter(new THREE.Vector3()),
        dir: new THREE.Vector3(...ch.view).normalize(),
        dist: (extent * FOV_FIT + 0.15) * ch.zoom,
      };
    });
  }, [loadedIds, scene]);

  // A drag/zoom by the user takes over the camera until they scroll again.
  useEffect(() => {
    if (!controls) return;
    const onStart = () => useTourStore.getState().setManual(true);
    controls.addEventListener("start", onStart);
    return () => controls.removeEventListener("start", onStart);
  }, [controls]);

  const goalPos = useMemo(() => new THREE.Vector3(), []);
  const goalTarget = useMemo(() => new THREE.Vector3(), []);
  const dir = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, delta) => {
    if (!keyframes || !controls) return;
    const { manual, reducedMotion } = useTourStore.getState();
    if (manual) return;

    const last = keyframes.length - 1;
    const p = THREE.MathUtils.clamp(tourScroll.progress, 0, last);
    let i = Math.min(Math.floor(p), last - 1);
    let t = p - i;
    if (reducedMotion) {
      i = Math.round(p) === last ? last - 1 : Math.round(p);
      t = Math.round(p) === last ? 1 : 0;
    } else {
      // Hold on each chapter for the middle of the scroll, then ease to the next.
      t = THREE.MathUtils.smootherstep(t, 0.3, 0.85);
    }
    const a = keyframes[i];
    const b = keyframes[i + 1];

    goalTarget.lerpVectors(a.target, b.target, t);
    dir.lerpVectors(a.dir, b.dir, t);
    if (dir.lengthSq() < 1e-4) dir.set(1, 0, 0); // opposite directions: swing around the side
    dir.normalize();
    goalPos.copy(goalTarget).addScaledVector(dir, THREE.MathUtils.lerp(a.dist, b.dist, t));

    const k = reducedMotion ? 1 : 1 - Math.exp(-delta * 3.2);
    camera.position.lerp(goalPos, k);
    controls.target.lerp(goalTarget, k);
    controls.update();
  });

  return null;
}
