"use client";

import { create } from "zustand";
import type { CameraCommand, LayerMode, SystemId } from "@/types/anatomy";
import { PRIMARY_MODEL, type ModelSource } from "@/lib/modelConfig";

export interface ModelLoadState {
  /** Model currently shown (switches to the placeholder if the primary fails). */
  active: ModelSource;
  status: "loading" | "ready" | "fallback" | "error";
  loadedBytes: number;
  totalBytes: number;
  error: string | null;
}

/**
 * Global viewer state. The 3D scene and the HTML UI talk only through this store,
 * so the 3D components stay independent of the interface layout.
 */
interface AnatomyState {
  selectedId: string | null;
  hoveredId: string | null;
  /** Individually hidden meshes. */
  hiddenIds: Set<string>;
  /** Systems switched off in the sidebar. */
  hiddenSystems: Set<SystemId>;
  /** When set, only this mesh is shown. */
  isolatedId: string | null;
  /** Mesh ids actually present in the loaded model. */
  loadedIds: string[];
  autoRotate: boolean;
  layerMode: LayerMode;
  showLabels: boolean;
  /** Structures emphasised by a guided experience (tour); others are ghosted. */
  highlightIds: string[];
  model: ModelLoadState;
  /** Latest camera request; `nonce` makes repeated identical commands fire. */
  cameraCommand: (CameraCommand & { nonce: number }) | null;

  select: (id: string | null) => void;
  hover: (id: string | null) => void;
  toggleHidden: (id: string) => void;
  toggleSystem: (id: SystemId) => void;
  isolate: (id: string | null) => void;
  resetVisibility: () => void;
  setLoadedIds: (ids: string[]) => void;
  toggleAutoRotate: () => void;
  sendCamera: (cmd: CameraCommand) => void;
  setModel: (patch: Partial<ModelLoadState>) => void;
  setLayerMode: (mode: LayerMode) => void;
  toggleLabels: () => void;
  setHighlight: (ids: string[]) => void;
}

let nonce = 0;

export const useAnatomyStore = create<AnatomyState>((set) => ({
  selectedId: null,
  hoveredId: null,
  hiddenIds: new Set(),
  hiddenSystems: new Set(),
  isolatedId: null,
  loadedIds: [],
  autoRotate: false,
  layerMode: "translucent",
  showLabels: true,
  highlightIds: [],
  model: { active: PRIMARY_MODEL, status: "loading", loadedBytes: 0, totalBytes: 0, error: null },
  cameraCommand: null,

  select: (id) => set({ selectedId: id }),
  hover: (id) => set((s) => (s.hoveredId === id ? s : { hoveredId: id })),
  toggleHidden: (id) =>
    set((s) => {
      const hiddenIds = new Set(s.hiddenIds);
      if (hiddenIds.has(id)) hiddenIds.delete(id);
      else hiddenIds.add(id);
      return { hiddenIds, isolatedId: s.isolatedId === id ? null : s.isolatedId };
    }),
  toggleSystem: (id) =>
    set((s) => {
      const hiddenSystems = new Set(s.hiddenSystems);
      if (hiddenSystems.has(id)) hiddenSystems.delete(id);
      else hiddenSystems.add(id);
      return { hiddenSystems };
    }),
  isolate: (id) => set({ isolatedId: id }),
  resetVisibility: () => set({ hiddenIds: new Set(), hiddenSystems: new Set(), isolatedId: null }),
  setLoadedIds: (ids) => set({ loadedIds: ids }),
  toggleAutoRotate: () => set((s) => ({ autoRotate: !s.autoRotate })),
  sendCamera: (cmd) => set({ cameraCommand: { ...cmd, nonce: ++nonce } }),
  setModel: (patch) => set((s) => ({ model: { ...s.model, ...patch } })),
  setLayerMode: (layerMode) => set({ layerMode }),
  toggleLabels: () => set((s) => ({ showLabels: !s.showLabels })),
  setHighlight: (ids) =>
    set((s) => (ids.length === s.highlightIds.length && ids.every((id, i) => id === s.highlightIds[i]) ? s : { highlightIds: ids })),
}));

/** Single source of truth for whether a mesh should be rendered. */
export function isMeshVisible(
  id: string,
  system: SystemId | undefined,
  s: Pick<AnatomyState, "hiddenIds" | "hiddenSystems" | "isolatedId" | "layerMode">,
): boolean {
  if (s.isolatedId) return id === s.isolatedId;
  if (s.hiddenIds.has(id)) return false;
  if (system && s.hiddenSystems.has(system)) return false;
  // Layers: skin is removed when dissected; only bones remain in skeletal view.
  if (system === "integumentary" && (s.layerMode === "dissected" || s.layerMode === "skeletal")) return false;
  if (s.layerMode === "skeletal" && system !== "skeletal") return false;
  return true;
}
