import { getTopic } from "@/data/topics";
import type { LearningEvent } from "./events";

/** Structures the student really looked at (3 s or more in a 3D world), newest first, one per structure. */
export function recentStructures(events: readonly LearningEvent[], max = 4): string[] {
  const out: string[] = [];
  for (let i = events.length - 1; i >= 0 && out.length < max; i--) {
    const e = events[i];
    if (e.kind !== "explored" || !e.topic?.startsWith("organ:") || out.includes(e.topic)) continue;
    if (getTopic(e.topic)) out.push(e.topic);
  }
  return out;
}
