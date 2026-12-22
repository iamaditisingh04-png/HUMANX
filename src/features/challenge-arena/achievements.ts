import { BANK } from "./bank/all";
import type { ArenaRecord } from "./record";

export type BadgeId = "first-discovery" | "organ-explorer" | "anatomy-beginner" | "system-specialist" | "perfect-round" | "speed-explorer" | "pathology-investigator" | "anatomy-master";

export interface Badge {
  id: BadgeId;
  title: string;
  /** The exact condition, shown to the student. */
  how: string;
  goal: number;
  /** Read from the record alone, so an achievement can't unlock without the activity behind it. */
  progress: (r: ArenaRecord) => number;
}

const known = (r: ArenaRecord) => BANK.filter((q) => (r.seen[q.id]?.right ?? 0) > 0);
const in3D = (r: ArenaRecord) => new Set(known(r).filter((q) => q.type === "identify" || q.type === "find").map((q) => q.structure)).size;
const conditions = (r: ArenaRecord) => new Set(known(r).filter((q) => q.topic.startsWith("disease:") && q.type !== "match").map((q) => q.topic)).size;
const stages = (r: ArenaRecord) => Object.values(r.stages);

export const BADGES: Badge[] = [
  { id: "first-discovery", title: "First Discovery", how: "Identify one structure on the 3D model", goal: 1, progress: in3D },
  { id: "organ-explorer", title: "Organ Explorer", how: "Identify 10 different structures on the 3D model", goal: 10, progress: in3D },
  { id: "anatomy-beginner", title: "Anatomy Beginner", how: "Answer 15 different beginner questions right", goal: 15, progress: (r) => known(r).filter((q) => q.difficulty === "beginner").length },
  { id: "perfect-round", title: "Perfect Round", how: "Finish a challenge of 5 or more questions with every answer right", goal: 1, progress: (r) => r.totals.perfect },
  { id: "speed-explorer", title: "Speed Explorer", how: "Get 10 right in a Timed Challenge with at least 80% accuracy", goal: 1, progress: (r) => r.totals.fast },
  { id: "pathology-investigator", title: "Pathology Investigator", how: "Answer questions right on 8 different conditions", goal: 8, progress: conditions },
  { id: "system-specialist", title: "System Specialist", how: "Pass all three mastery stages of one body system", goal: 3, progress: (r) => Math.max(0, ...stages(r)) },
  { id: "anatomy-master", title: "Anatomy Master", how: "Pass all three mastery stages of 5 body systems", goal: 5, progress: (r) => stages(r).filter((n) => n >= 3).length },
];
export const BADGE = Object.fromEntries(BADGES.map((b) => [b.id, b])) as Record<BadgeId, Badge>;
