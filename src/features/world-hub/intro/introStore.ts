"use client";

import { create } from "zustand";
import type { IntroMode } from "./timeline";

/**
 * "pending" until the hub has decided (the server render shows the dark cover, so the hub never
 * flashes before an intro); "off" when it is not playing; "leaving" while a skip blends to the hub.
 */
export type IntroPhase = "pending" | "playing" | "leaving" | "off";

interface IntroState {
  phase: IntroPhase;
  mode: IntroMode;
  sound: boolean;
  play: (mode: IntroMode) => void;
  setMode: (mode: IntroMode) => void;
  skip: () => void;
  finish: () => void;
  setSound: (on: boolean) => void;
}

export const useIntroStore = create<IntroState>((set, get) => ({
  phase: "pending",
  mode: "full",
  sound: false,
  play: (mode) => {
    introClock.t = 0;
    introClock.skippedAt = null;
    introClock.leave = 0;
    set({ phase: "playing", mode });
  },
  setMode: (mode) => set({ mode }),
  skip: () => {
    if (get().phase !== "playing") return;
    introClock.skippedAt = introClock.t;
    set({ phase: "leaving" });
  },
  finish: () => {
    owed = false;
    // The sound ends with the sequence; a replay starts silent (sound needs its own click).
    set({ phase: "off", sound: false });
  },
  setSound: (sound) => set({ sound }),
}));

/**
 * Playback time, advanced by the overlay's frame loop with clamped steps (a hidden tab pauses
 * the sequence instead of jumping through it). The 3D director reads it; nothing else ticks.
 */
export const introClock: { t: number; skippedAt: number | null; leave: number } = { t: 0, skippedAt: null, leave: 0 };

// Development only: lets a test jump to a moment of the sequence (window.__hxIntro.t = 14).
if (process.env.NODE_ENV === "development" && typeof window !== "undefined") (window as unknown as { __hxIntro: typeof introClock }).__hxIntro = introClock;

/** How long a skip takes to blend into the hub. */
export const SKIP_SECONDS = 0.9;

const SEEN = "hx-intro-seen";
/** Set from the first entry until the sequence ends, so a remount (React's development double
 * mount, or a re-render of the page) continues to owe the visitor the intro. */
let owed = false;
/** True when this visit to the hub should open with the sequence (once per browser session). */
export function claimIntro(): boolean {
  if (!introSeen()) {
    markIntroSeen();
    owed = true;
  }
  return owed;
}
/** Once per browser session; the hub's replay control ignores this. */
export function introSeen(): boolean {
  try {
    return sessionStorage.getItem(SEEN) === "1";
  } catch {
    return true; // storage blocked: don't force the sequence on every visit
  }
}
export function markIntroSeen() {
  try {
    sessionStorage.setItem(SEEN, "1");
  } catch {
    /* ignore */
  }
}
