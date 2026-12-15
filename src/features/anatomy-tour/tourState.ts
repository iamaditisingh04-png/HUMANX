"use client";

import { create } from "zustand";

/**
 * Scroll position is written here by the page and read every frame by the camera rig.
 * `progress` is a plain mutable value (not React state) so scrolling causes no re-renders.
 */
export const tourScroll = {
  /** Continuous chapter position: 2.5 = halfway between chapter 2 and 3. */
  progress: 0,
};

interface TourState {
  chapter: number;
  /** The user orbited manually; the rig waits until the next scroll. */
  manual: boolean;
  reducedMotion: boolean;
  setChapter: (i: number) => void;
  setManual: (manual: boolean) => void;
  setReducedMotion: (v: boolean) => void;
}

export const useTourStore = create<TourState>((set) => ({
  chapter: 0,
  manual: false,
  reducedMotion: false,
  setChapter: (chapter) => set((s) => (s.chapter === chapter ? s : { chapter })),
  setManual: (manual) => set((s) => (s.manual === manual ? s : { manual })),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
}));
