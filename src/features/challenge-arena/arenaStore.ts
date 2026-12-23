"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { toast } from "@/components/ui/toast";
import { newId, safeStorage } from "@/lib/browserStorage";
import { openVariant } from "@/lib/openVariant";
import type { Given, Setup } from "./engine";
import { track } from "@/features/progress/recorder";
import { addTime, answerRun, EMPTY_RECORD, finishRun, nextQuestion, readArena, startRun, type ArenaRecord } from "./record";

interface ArenaState extends ArenaRecord {
  /** False until the saved record has been read, so "nothing yet" is never shown too early. */
  ready: boolean;
  /** Storage refused a write: progress lasts only until the page closes. */
  unsaved: boolean;
  start: (setup: Setup) => boolean;
  answer: (given: Given) => void;
  /** Leaves out a 3D question that can't be shown. Not counted as right or wrong. */
  skip: () => void;
  next: () => void;
  tick: (ms: number) => void;
  /** Closes the finished challenge. Returns the saved attempt's id, or null when nothing was answered. */
  finish: () => string | null;
  /** Gives up the open challenge. XP from its answers stays. */
  abandon: () => void;
  /** Returns a function that puts everything back. */
  reset: () => () => void;
}

const KEY = "humanx-arena";
const recordOf = ({ xp, seen, attempts, totals, best, stages, days, daily, badges, run }: ArenaRecord): ArenaRecord => ({ xp, seen, attempts, totals, best, stages, days, daily, badges, run });

export const useArenaStore = create<ArenaState>()(
  persist(
    (set, get) => ({
      ...EMPTY_RECORD,
      ready: false,
      unsaved: false,
      start: (setup) => {
        const next = startRun(recordOf(get()), setup, newId(), new Date(), openVariant.current);
        if (next) set(next);
        return !!next;
      },
      answer: (given) => {
        const before = get().run?.answers.length ?? 0;
        set((s) => answerRun(recordOf(s), given, Date.now()));
        const last = get().run?.answers[before];
        if (last && last.ok !== null) track({ kind: "answered", ref: last.q, correct: last.ok, world: "arena" });
      },
      skip: () => set((s) => answerRun(recordOf(s), null, Date.now(), true)),
      next: () => set((s) => nextQuestion(recordOf(s))),
      tick: (ms) => set((s) => addTime(recordOf(s), ms)),
      finish: () => {
        const id = get().run?.id;
        set((s) => finishRun(recordOf(s), new Date()));
        return get().attempts.some((a) => a.id === id) ? (id ?? null) : null;
      },
      abandon: () => set({ run: null }),
      reset: () => {
        const was = recordOf(get());
        set(EMPTY_RECORD);
        return () => set(was);
      },
    }),
    {
      name: KEY,
      version: 1,
      skipHydration: true, // the server has no saved record; it is read after the page mounts
      storage: createJSONStorage(() =>
        safeStorage(() => {
          // Set after the current write has finished, or this would start another one inside it.
          queueMicrotask(() => useArenaStore.getState().unsaved || useArenaStore.setState({ unsaved: true }));
          toast("Your browser is not saving data. Arena progress will be lost when you close this page.", { tone: "error" });
        }),
      ),
      partialize: (s): ArenaRecord => recordOf(s),
      merge: (saved, current) => ({ ...current, ...readArena(saved) }),
    },
  ),
);

/** Reads the saved record once, and again whenever another HUMANX tab changes it. */
let started = false;
export function loadArena() {
  if (started || typeof window === "undefined") return;
  started = true;
  const read = () => void Promise.resolve(useArenaStore.persist.rehydrate()).then(() => useArenaStore.setState({ ready: true }));
  read();
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) read();
  });
}
