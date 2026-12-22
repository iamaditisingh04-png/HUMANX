"use client";

import { useEffect, useRef } from "react";
import type { TopicKey } from "@/data/topics";
import { comparisonRef, type EventKind } from "@/features/progress/events";
import { track } from "@/features/progress/recorder";

/**
 * Research Lab activity, recorded in the shared learning record (features/progress). Only the paper id,
 * an optional HUMANX topic and, for knowledge checks, the score are sent: never titles, DOIs or notes.
 * The recorder drops repeats of the same reading activity on the same day.
 */
export function recordResearch(kind: Exclude<EventKind, "paper_comparison_completed">, paperId: string, topic: TopicKey | null, score?: number) {
  track({ kind, ref: paperId, world: "research", topic, score });
}

export function recordComparison(paperIds: readonly string[], topic: TopicKey | null) {
  const ref = comparisonRef(paperIds);
  if (ref) track({ kind: "paper_comparison_completed", ref, world: "research", topic });
}

/**
 * Calls `done` once, after the page has been visible for `seconds` in total while `active` (time in a
 * background tab does not count). Resets when `key` changes.
 */
export function useVisibleFor(key: string | null, active: boolean, seconds: number, done: () => void) {
  const fire = useRef(done);
  fire.current = done;
  useEffect(() => {
    if (!key || !active) return;
    let spent = 0;
    let fired = false;
    const tick = window.setInterval(() => {
      if (fired || document.visibilityState !== "visible") return;
      spent += 1;
      if (spent >= seconds) {
        fired = true;
        fire.current();
      }
    }, 1000);
    return () => window.clearInterval(tick);
  }, [key, active, seconds]);
}
