"use client";

import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { scenePicker } from "@/components/anatomy/picking";
import { useAnatomyStore } from "@/lib/store";
import { useArStore } from "./ar";

/** How far in front of the viewer the body stands, in metres. */
const AHEAD = 1.2;

/**
 * Runs an AR session on the page's own renderer, so the same model, materials and selection rules
 * are used. The body is scaled down to stand in front of the viewer; a tap picks a structure.
 */
export function ArBridge() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const session = useArStore((s) => s.session);
  const ray = useMemo(() => new THREE.Raycaster(), []);
  /** Whether the floor-level space was granted; otherwise the origin is the viewer's head. */
  const space = useMemo(() => ({ floor: true }), []);

  useEffect(() => {
    if (!session) return;
    const controller = gl.xr.getController(0);
    const tap = () => {
      ray.ray.origin.setFromMatrixPosition(controller.matrixWorld);
      ray.ray.direction.set(0, 0, -1).transformDirection(controller.matrixWorld);
      const id = scenePicker.pick?.(ray);
      if (id !== undefined) useAnatomyStore.getState().select(id);
    };
    controller.addEventListener("select", tap);
    scene.add(controller);
    gl.xr.enabled = true;
    space.floor = true;
    gl.xr.setReferenceSpaceType("local-floor");
    gl.xr.setSession(session as unknown as XRSession).catch(() => {
      // Some devices have no floor-level space; fall back to the viewer's own.
      space.floor = false;
      gl.xr.setReferenceSpaceType("local");
      return gl.xr.setSession(session as unknown as XRSession);
    }).catch((e: Error) => useArStore.setState({ error: e.message }));
    return () => {
      controller.removeEventListener("select", tap);
      scene.remove(controller);
      scene.scale.setScalar(1);
      scene.position.set(0, 0, 0);
      scene.rotation.set(0, 0, 0);
      useAnatomyStore.getState().sendCamera({ type: "reset" });
    };
  }, [session, gl, scene, ray, space]);

  useFrame(() => {
    if (!session) return;
    const { scale, turn } = useArStore.getState();
    scene.scale.setScalar(scale);
    scene.rotation.y = turn;
    // About table height in front of the viewer.
    scene.position.set(0, space.floor ? 0.75 : -0.85, -AHEAD);
  });
  return null;
}
