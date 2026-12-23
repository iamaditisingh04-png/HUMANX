"use client";

import { useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useAnatomyStore } from "@/lib/store";
import { placeLabels, type LabelBox } from "../spatial";
import { spatialLabels } from "./labels";

/**
 * Places the structure labels: beside what they name, never on top of each other, and fainter
 * the farther away their structure is. Moves the page's own elements, so nothing re-renders.
 */
export function SpatialLabelTracker() {
  const scene = useThree((s) => s.scene);
  const variant = useAnatomyStore((s) => s.variant);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- positions belong to one body
  const anchors = useMemo(() => new Map<string, THREE.Vector3>(), [variant]);
  const was = useMemo(() => new WeakMap<HTMLElement, { x: number; y: number; side: -1 | 1; width: number }>(), []);
  const v = useMemo(() => new THREE.Vector3(), []);

  const anchorOf = (id: string) => {
    let a = anchors.get(id);
    if (!a) {
      const o = scene.getObjectByName(id);
      if (!o) return null;
      a = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
      anchors.set(id, a);
    }
    return a;
  };

  useFrame(({ camera, size }, dt) => {
    if (!spatialLabels.size) return;
    const show = useAnatomyStore.getState().showLabels;
    const list: { el: HTMLElement; box: LabelBox }[] = [];
    for (const [id, el] of spatialLabels) {
      const a = anchorOf(id);
      if (a) v.copy(a).project(camera);
      const inView = a && show && v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.1;
      if (!inView) {
        el.style.opacity = "0";
        el.style.visibility = "hidden";
        was.delete(el);
        continue;
      }
      const before = was.get(el);
      list.push({ el, box: { x: (v.x * 0.5 + 0.5) * size.width, y: (-v.y * 0.5 + 0.5) * size.height, depth: camera.position.distanceTo(a), width: before?.width ?? el.querySelector("button")?.offsetWidth ?? 100, side: before?.side ?? 1 } });
    }
    if (!list.length) return;
    const placed = placeLabels(list.map((l) => l.box), size.width, size.height);
    const k = 1 - Math.exp(-dt * 10);
    list.forEach(({ el, box }, i) => {
      const p = placed[i];
      const b = was.get(el);
      // Glide to a new place, except when a label first appears.
      const x = b && b.side === p.side ? b.x + (p.x - b.x) * k : p.x;
      const y = b ? b.y + (p.y - b.y) * k : p.y;
      was.set(el, { x, y, side: p.side, width: box.width });
      el.style.visibility = "visible";
      el.style.opacity = (0.5 + p.near * 0.5).toFixed(2);
      el.style.zIndex = String(Math.round(p.near * 10));
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      const text = el.firstElementChild as HTMLElement;
      text.style.transform = `translate(${p.side > 0 ? "0" : "-100%"}, -50%)`;
      const line = el.querySelector("line");
      line?.setAttribute("x2", (box.x - x).toFixed(1));
      line?.setAttribute("y2", (box.y - y).toFixed(1));
    });
  });
  return null;
}
