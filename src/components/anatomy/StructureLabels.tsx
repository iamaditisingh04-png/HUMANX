"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useMemo } from "react";
import * as THREE from "three";
import { useAnatomyStore } from "@/lib/store";

/**
 * Bridge between the 3D scene and the DOM label overlay.
 * DOM label elements register themselves here; the tracker below positions them
 * every frame by projecting the structure's centre to screen space. No React state
 * changes per frame, and no portals inside the canvas.
 */
export type LabelSlot = "selected" | "hovered";
export const labelElements: Partial<Record<LabelSlot, HTMLElement | null>> = {};

const tmp = new THREE.Vector3();

export function LabelTracker() {
  const scene = useThree((s) => s.scene);
  const variant = useAnatomyStore((s) => s.variant);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- positions belong to one body
  const anchors = useMemo(() => new Map<string, THREE.Vector3 | null>(), [variant]);

  const anchorOf = (id: string) => {
    if (!anchors.has(id)) {
      const obj = scene.getObjectByName(id);
      anchors.set(id, obj ? new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3()) : null);
    }
    return anchors.get(id) ?? null;
  };

  useFrame(({ camera, size }) => {
    const s = useAnatomyStore.getState();
    const ids: Record<LabelSlot, string | null> = {
      selected: s.selectedId,
      hovered: s.hoveredId !== s.selectedId ? s.hoveredId : null,
    };
    for (const slot of ["selected", "hovered"] as const) {
      const el = labelElements[slot];
      if (!el) continue;
      const id = ids[slot];
      const anchor = id && s.showLabels ? anchorOf(id) : null;
      if (!anchor) {
        el.style.opacity = "0";
        continue;
      }
      tmp.copy(anchor).project(camera);
      const behind = tmp.z > 1;
      const x = (tmp.x * 0.5 + 0.5) * size.width;
      const y = (-tmp.y * 0.5 + 0.5) * size.height;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      el.style.opacity = behind ? "0" : "1";
    }
  });

  return null;
}
