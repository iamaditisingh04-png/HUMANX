"use client";

import { create } from "zustand";
import { currentBody, openBody } from "@/lib/store";
import { TOURS, type TourId } from "./tourSteps";

export type GuideLevel = "beginner" | "advanced";

interface GuideState {
  active: boolean;
  tourId: TourId;
  step: number;
  /** Auto-advance after each step's narration (or reading time). */
  playing: boolean;
  level: GuideLevel;
  speech: boolean;
  /** Waits for a tour that was asked for before the model had loaded. */
  pending: { tourId: TourId; level?: GuideLevel; step?: number } | null;
  start: (tourId?: TourId, level?: GuideLevel, step?: number) => void;
  request: (pending: GuideState["pending"]) => void;
  exit: () => void;
  goTo: (step: number) => void;
  setPlaying: (playing: boolean) => void;
  setLevel: (level: GuideLevel) => void;
  setSpeech: (speech: boolean) => void;
}

export const useGuideStore = create<GuideState>((set) => ({
  active: false,
  tourId: "full",
  pending: null,
  step: 0,
  playing: false,
  level: "beginner",
  speech: false,
  start: (tourId = "full", level, step = 0) => {
    const needs = TOURS[tourId].variant;
    if (needs && needs !== currentBody()) {
      // The other body loads first; the tour starts as soon as it is there.
      openBody(needs);
      set((s) => ({ active: false, playing: false, pending: { tourId, level: level ?? s.level, step } }));
      return;
    }
    set((s) => ({ active: true, tourId, step, playing: true, pending: null, level: level ?? s.level }));
  },
  request: (pending) => set({ pending }),
  exit: () => set({ active: false, playing: false }),
  goTo: (step) => set({ step }),
  setPlaying: (playing) => set({ playing }),
  setLevel: (level) => set({ level }),
  setSpeech: (speech) => set({ speech }),
}));
