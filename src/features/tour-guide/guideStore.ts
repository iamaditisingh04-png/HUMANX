"use client";

import { create } from "zustand";

export type GuideLevel = "beginner" | "advanced";

interface GuideState {
  active: boolean;
  step: number;
  /** Auto-advance after each step's narration (or reading time). */
  playing: boolean;
  level: GuideLevel;
  speech: boolean;
  start: () => void;
  exit: () => void;
  goTo: (step: number) => void;
  setPlaying: (playing: boolean) => void;
  setLevel: (level: GuideLevel) => void;
  setSpeech: (speech: boolean) => void;
}

export const useGuideStore = create<GuideState>((set) => ({
  active: false,
  step: 0,
  playing: false,
  level: "beginner",
  speech: false,
  start: () => set({ active: true, step: 0, playing: true }),
  exit: () => set({ active: false, playing: false }),
  goTo: (step) => set({ step }),
  setPlaying: (playing) => set({ playing }),
  setLevel: (level) => set({ level }),
  setSpeech: (speech) => set({ speech }),
}));
