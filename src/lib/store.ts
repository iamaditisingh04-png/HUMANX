"use client";

import { create } from "zustand";
import type { AnatomyVariant, CameraCommand, LayerMode, SystemId } from "@/types/anatomy";
import { openVariant } from "@/lib/openVariant";
import { DEFAULT_VARIANT, isVariant, modelOf, PRIMARY_MODEL, variantFor, type ModelSource } from "@/lib/modelConfig";

export interface ModelLoadState {
  /** Model currently shown (switches to the placeholder if the primary fails). */
  active: ModelSource;
  status: "loading" | "ready" | "fallback" | "error";
  loadedBytes: number;
  totalBytes: number;
  error: string | null;
  /** Goes up each time the student asks to load a failed model again. */
  attempt: number;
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
  /** Body being studied. Changes only through setVariant, and only to a variant that has a model. */
  variant: AnatomyVariant;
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
  /** Opens another variant. Everything tied to the old body is cleared; saved learning is not touched. */
  setVariant: (variant: AnatomyVariant) => boolean;
  /** Loads the chosen body again after it failed, without reloading the page. */
  retryModel: () => void;
  setLayerMode: (mode: LayerMode) => void;
  toggleLabels: () => void;
  setHighlight: (ids: string[]) => void;
}

let nonce = 0;

export const useAnatomyStore = create<AnatomyState>((set, get) => ({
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
  model: { active: PRIMARY_MODEL, status: "loading", loadedBytes: 0, totalBytes: 0, error: null, attempt: 0 },
  variant: DEFAULT_VARIANT,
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
  setVariant: (variant) => {
    const active = modelOf(variant);
    if (!active) return false;
    if (variant === get().variant) return true;
    openVariant.current = variant;
    set({
      variant,
      model: { active, status: "loading", loadedBytes: 0, totalBytes: 0, error: null, attempt: get().model.attempt },
      loadedIds: [],
      selectedId: null,
      hoveredId: null,
      hiddenIds: new Set(),
      hiddenSystems: new Set(),
      isolatedId: null,
      highlightIds: [],
      cameraCommand: null,
    });
    return true;
  },
  retryModel: () =>
    set((s) => ({ loadedIds: [], model: { active: modelOf(s.variant) ?? PRIMARY_MODEL, status: "loading", loadedBytes: 0, totalBytes: 0, error: null, attempt: s.model.attempt + 1 } })),
  setLayerMode: (layerMode) => set({ layerMode }),
  toggleLabels: () => set((s) => ({ showLabels: !s.showLabels })),
  setHighlight: (ids) =>
    set((s) => (ids.length === s.highlightIds.length && ids.every((id, i) => id === s.highlightIds[i]) ? s : { highlightIds: ids })),
}));

const BODY_KEY = "humanx-body";
let decided = false;

/** The student's own choice of body, remembered on this device. */
export function chooseVariant(variant: AnatomyVariant) {
  decided = true;
  if (!useAnatomyStore.getState().setVariant(variant)) return;
  try {
    localStorage.setItem(BODY_KEY, variant);
  } catch {
    // Storage can be blocked; the choice then lasts for this visit only.
  }
}

/** Opens the remembered body once per visit, unless a link or a lesson has already decided. */
export function restoreVariant() {
  if (decided) return;
  decided = true;
  try {
    const saved = localStorage.getItem(BODY_KEY);
    if (isVariant(saved)) useAnatomyStore.getState().setVariant(saved);
  } catch {
    // Nothing remembered.
  }
}

/** The body that is or will be shown. Restores the remembered choice first, so nothing decides on the default by mistake. */
export function currentBody(): AnatomyVariant {
  restoreVariant();
  return useAnatomyStore.getState().variant;
}

/**
 * Opens a body that has these structures, if the open one has none of them. Used by links, tours,
 * questions and lessons, so nobody is sent to a structure that is not there. The remembered choice stays.
 */
export function openBodyWith(ids: readonly string[]) {
  useAnatomyStore.getState().setVariant(variantFor(ids, currentBody()));
}
/** Opens a given body for a lesson, tour or shared view, without changing the remembered choice. */
export function openBody(variant: AnatomyVariant) {
  decided = true;
  useAnatomyStore.getState().setVariant(variant);
}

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
