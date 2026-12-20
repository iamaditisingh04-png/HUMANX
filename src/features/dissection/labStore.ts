"use client";

import { create } from "zustand";
import { useAnatomyStore } from "@/lib/store";
import { LAYERS, membersOf, layerOf, type LayerId } from "./layers";

/**
 * Dissection state, separate from the shared viewer store and from the Living Human simulation.
 * Nothing here touches geometry: a structure is "removed" only by listing it, so every operation
 * is reversible. The scene and panels read `stageOf` for what is currently shown.
 */
export type LabMode = "dissect" | "explode" | "section";
export type Axis = "axial" | "sagittal" | "coronal";
export type Level = "beginner" | "advanced";
export type Panel = "inspect" | "guide" | "check";

/** The reversible part: what undo, redo and restore act on. */
export interface Dissection {
  hidden: ReadonlySet<string>;
  isolated: string | null;
  /** Opacity per structure; absent = 1. */
  alpha: Readonly<Record<string, number>>;
}

/** A view set by a guided step or a question. It overlays the student's dissection, never replaces it. */
export interface Staging {
  hidden: string[];
  alpha?: Record<string, number>;
  highlight: string[];
}

export interface Progress {
  examined: string[];
  /** Guided sequence id → highest step reached (1-based). */
  guides: Record<string, number>;
  completed: string[];
  answered: number;
  correct: number;
}

interface LabState {
  mode: LabMode;
  dissection: Dissection;
  past: Dissection[];
  future: Dissection[];
  /** 0–1 separation. */
  separation: number;
  axis: Axis;
  /** Plane position in metres per axis (sagittal x, axial y, coronal z). */
  plane: Record<Axis, number>;
  flip: boolean;
  level: Level;
  panel: Panel;
  staging: Staging | null;
  guide: { id: string; step: number; paused: boolean } | null;
  /** The student's own dissection, kept while a guide is running. */
  beforeGuide: Dissection | null;
  progress: Progress;

  set: (p: Partial<Pick<LabState, "mode" | "separation" | "axis" | "flip" | "level" | "panel" | "staging">>) => void;
  setPlane: (v: number) => void;
  hide: (ids: string[]) => void;
  reveal: (ids: string[]) => void;
  isolate: (id: string | null) => void;
  setAlpha: (ids: string[], a: number, commit: boolean) => void;
  soloLayer: (layer: LayerId) => void;
  peel: () => void;
  revealAll: () => void;
  undo: () => void;
  redo: () => void;
  /** Back to the intact body. Returns a function that restores what was there. */
  resetDissection: () => () => void;
  examine: (id: string) => void;
  startGuide: (id: string) => void;
  goStep: (step: number, total: number) => void;
  pauseGuide: (stage: Staging | null) => void;
  resumeGuide: () => void;
  exitGuide: () => void;
  recordAnswer: (correct: boolean) => void;
  hydrateProgress: () => void;
  resetProgress: () => void;
  leave: () => void;
}

/** The whole body, raised enough to stand clear of the toolbar on wide screens. */
export function homeCamera() {
  const wide = typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches;
  useAnatomyStore.getState().sendCamera({ type: "frame", organIds: ["skin"], direction: [0, 0.03, 1], zoom: wide ? 0.88 : 0.75, lift: wide ? 0.07 : 0 });
}

const INTACT: Dissection = { hidden: new Set(), isolated: null, alpha: {} };
const NO_PROGRESS: Progress = { examined: [], guides: {}, completed: [], answered: 0, correct: 0 };
const KEY = "humanx-dissection-progress";
const HISTORY = 60;

const loaded = () => useAnatomyStore.getState().loadedIds;

function save(p: Progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // Storage can be blocked; progress then lasts for this visit only.
  }
  return p;
}

export const useLabStore = create<LabState>((set, get) => {
  /** Applies a dissection change and records the previous state for undo. */
  const commit = (next: Partial<Dissection>) =>
    set((s) => ({ dissection: { ...s.dissection, ...next }, past: [...s.past, s.dissection].slice(-HISTORY), future: [] }));

  return {
    mode: "dissect",
    dissection: INTACT,
    past: [],
    future: [],
    separation: 0.7,
    axis: "axial",
    plane: { axial: 1.29, sagittal: 0, coronal: 0.01 },
    flip: false,
    level: "beginner",
    panel: "inspect",
    staging: null,
    guide: null,
    beforeGuide: null,
    progress: NO_PROGRESS,

    set: (p) => set(p),
    setPlane: (v) => set((s) => ({ plane: { ...s.plane, [s.axis]: v } })),

    hide: (ids) => {
      const d = get().dissection;
      const add = ids.filter((id) => !d.hidden.has(id));
      if (!add.length && !d.isolated) return;
      commit({ hidden: new Set([...d.hidden, ...add]), isolated: d.isolated && ids.includes(d.isolated) ? null : d.isolated });
    },
    reveal: (ids) => {
      const d = get().dissection;
      const hidden = new Set(d.hidden);
      ids.forEach((id) => hidden.delete(id));
      commit({ hidden, isolated: null });
    },
    isolate: (id) => {
      if (get().dissection.isolated !== id) commit({ isolated: id });
    },
    setAlpha: (ids, a, record) => {
      const d = get().dissection;
      const alpha = { ...d.alpha };
      ids.forEach((id) => {
        if (a >= 0.995) delete alpha[id];
        else alpha[id] = a;
      });
      // A slider drag records one undo step (on its first change), not one per pixel.
      if (record) commit({ alpha });
      else set({ dissection: { ...d, alpha } });
    },
    soloLayer: (layer) => commit({ hidden: new Set(loaded().filter((id) => layerOf(id) !== layer)), isolated: null }),
    peel: () => {
      const d = get().dissection;
      const left = LAYERS.map((l) => membersOf(l.id, loaded()).filter((id) => !d.hidden.has(id))).filter((m) => m.length);
      if (left.length > 1) commit({ hidden: new Set([...d.hidden, ...left[0]]), isolated: null });
    },
    revealAll: () => commit({ hidden: new Set(), isolated: null }),
    undo: () =>
      set((s) => (s.past.length ? { dissection: s.past[s.past.length - 1], past: s.past.slice(0, -1), future: [s.dissection, ...s.future] } : s)),
    redo: () => set((s) => (s.future.length ? { dissection: s.future[0], future: s.future.slice(1), past: [...s.past, s.dissection] } : s)),
    resetDissection: () => {
      const { dissection, past, future, mode, separation, flip } = get();
      set({ dissection: INTACT, past: [], future: [], mode: "dissect", separation: 0.7, flip: false });
      return () => set({ dissection, past, future, mode, separation, flip });
    },

    examine: (id) =>
      set((s) => (s.progress.examined.includes(id) ? s : { progress: save({ ...s.progress, examined: [...s.progress.examined, id] }) })),

    startGuide: (id) =>
      set((s) => ({
        guide: { id, step: 0, paused: false },
        beforeGuide: s.beforeGuide ?? s.dissection,
        mode: "dissect",
        panel: "guide",
        progress: save({ ...s.progress, guides: { ...s.progress.guides, [id]: Math.max(1, s.progress.guides[id] ?? 0) } }),
      })),
    goStep: (step, total) =>
      set((s) => {
        if (!s.guide || step < 0 || step >= total) return s;
        const { id } = s.guide;
        const done = step === total - 1 && !s.progress.completed.includes(id);
        return {
          guide: { id, step, paused: false },
          mode: "dissect",
          progress: save({
            ...s.progress,
            guides: { ...s.progress.guides, [id]: Math.max(step + 1, s.progress.guides[id] ?? 0) },
            completed: done ? [...s.progress.completed, id] : s.progress.completed,
          }),
        };
      }),
    // Pausing hands the student the current view to dissect freely.
    pauseGuide: (stage) =>
      set((s) =>
        s.guide
          ? {
              guide: { ...s.guide, paused: true },
              staging: null,
              dissection: stage ? { hidden: new Set(stage.hidden), isolated: null, alpha: stage.alpha ?? {} } : s.dissection,
              past: [],
              future: [],
            }
          : s,
      ),
    resumeGuide: () => set((s) => (s.guide ? { guide: { ...s.guide, paused: false }, mode: "dissect", panel: "guide" } : s)),
    exitGuide: () => set((s) => ({ guide: null, staging: null, dissection: s.beforeGuide ?? s.dissection, beforeGuide: null, past: [], future: [] })),

    recordAnswer: (correct) =>
      set((s) => ({ progress: save({ ...s.progress, answered: s.progress.answered + 1, correct: s.progress.correct + (correct ? 1 : 0) }) })),
    hydrateProgress: () => {
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) set({ progress: { ...NO_PROGRESS, ...(JSON.parse(raw) as Partial<Progress>) } });
      } catch {
        // Unreadable progress is ignored; the student starts fresh.
      }
    },
    resetProgress: () => set({ progress: save(NO_PROGRESS) }),
    // Leaving the lab drops overlays and modes; the student's dissection is kept for this visit.
    leave: () => set((s) => ({ staging: null, guide: null, dissection: s.beforeGuide ?? s.dissection, beforeGuide: null, mode: "dissect" })),
  };
});

/** Opacity (0 = removed) of a structure in the current view. */
export function stageAlpha(id: string, s: Pick<LabState, "dissection" | "staging" | "mode">): number {
  // The skin encloses everything, so it can't move apart usefully: the exploded view sets it aside.
  if (s.mode === "explode" && id === "skin") return 0;
  if (s.staging) return s.staging.hidden.includes(id) ? 0 : s.staging.alpha?.[id] ?? 1;
  const d = s.dissection;
  if (d.isolated) return id === d.isolated ? 1 : 0;
  return d.hidden.has(id) ? 0 : d.alpha[id] ?? 1;
}
