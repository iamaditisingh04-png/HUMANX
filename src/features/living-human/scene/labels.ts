import * as THREE from "three";
import { create } from "zustand";

/** A label pinned to a point of the 3D scene, rendered as DOM by the Living Human overlay. */
export interface SimLabel {
  id: string;
  text: string;
  tone?: "oxy" | "deoxy" | "neural" | "muscle" | "neutral" | "schematic";
  /** Screen offset (px) of the text from its anchor; a leader line joins them. Negative dx = text on the left. */
  dx?: number;
  dy?: number;
}

/** Which labels exist (changes only when a simulation or pathway changes). */
export const useSimLabels = create<{ labels: SimLabel[]; setLabels: (l: SimLabel[]) => void }>((set) => ({
  labels: [],
  setLabels: (labels) => set({ labels }),
}));

/** World-space anchor of every label, and the DOM element showing it; positioned each frame. */
export const labelAnchors = new Map<string, THREE.Vector3>();
export const labelElements = new Map<string, HTMLElement>();
