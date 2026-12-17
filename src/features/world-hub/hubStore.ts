"use client";

import { create } from "zustand";
import type { SystemId } from "@/types/anatomy";

export interface HubExit {
  href: string;
  title: string;
  index: string;
  accent: string;
  /** Screen point the transition grows from. */
  origin: [number, number];
}

/** Hub-only UI state. The 3D rig reads it with getState() inside useFrame (no re-renders). */
interface HubState {
  hoveredWorld: string | null;
  hoveredSystem: SystemId | null;
  exit: HubExit | null;
  setHoveredWorld: (id: string | null) => void;
  setHoveredSystem: (id: SystemId | null) => void;
  setExit: (exit: HubExit | null) => void;
}

export const useHubStore = create<HubState>((set) => ({
  hoveredWorld: null,
  hoveredSystem: null,
  exit: null,
  setHoveredWorld: (hoveredWorld) => set({ hoveredWorld }),
  setHoveredSystem: (hoveredSystem) => set({ hoveredSystem }),
  setExit: (exit) => set({ exit }),
}));

/** The long intro plays once per browser session; returning to the hub uses a short one. */
let introPlayed = false;
export function consumeIntro(): "full" | "short" {
  const kind = introPlayed ? "short" : "full";
  introPlayed = true;
  return kind;
}

/** One representative structure per system marks where each system lives in the body. */
export const SYSTEM_HOTSPOTS: { system: SystemId; organ: string }[] = [
  { system: "nervous", organ: "brain" },
  { system: "endocrine", organ: "thyroid" },
  { system: "respiratory", organ: "lung_right" },
  { system: "cardiovascular", organ: "heart" },
  { system: "digestive", organ: "liver" },
  { system: "urinary", organ: "kidney_left" },
  { system: "skeletal", organ: "femur_left" },
];

/**
 * DOM marker elements, registered by the hub overlay and positioned every frame by the
 * scene's tracker (plain DOM, so no React roots live inside the canvas).
 */
export const hotspotElements: Partial<Record<SystemId, HTMLElement | null>> = {};
