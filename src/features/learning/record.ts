import type { SystemId } from "@/types/anatomy";
import { SYSTEM_BY_ID } from "@/data/systems";
import { getTopic, ORGAN_BASES, type TopicKey } from "@/data/topics";
import { LEVELS, type SourceLink, type TutorLevel } from "@/features/ai-tutor/types";

/**
 * The student's own learning record, kept only in this browser (localStorage). Everything here
 * comes from something the student did: nothing is estimated or pre-filled, and nothing is sent
 * anywhere unless the student asks for an AI summary of a note.
 */
export type NoteOrigin = "mine" | "ai" | "demo" | "summary";
export interface Note {
  id: string;
  title: string;
  body: string;
  system: SystemId | null;
  topic: TopicKey | null;
  origin: NoteOrigin;
  sources: SourceLink[];
  createdAt: number;
  updatedAt: number;
}
export interface Attempt {
  topic: TopicKey;
  correct: number;
  total: number;
  at: number;
}
export interface Lesson {
  title: string;
  topic: TopicKey | null;
  at: number;
}

export interface LearningRecord {
  level: TutorLevel;
  /** Topics the student chose to study. */
  plan: TopicKey[];
  explored: Record<string, { count: number; last: number }>;
  /** Bookmarked structures, without their side. */
  bookmarks: string[];
  lessons: Record<string, Lesson>;
  attempts: Attempt[];
  notes: Note[];
}

const record = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** Reads a saved record defensively: anything malformed or no longer in HUMANX is left out. */
export function readRecord(raw: unknown): LearningRecord {
  const r = record(raw);
  const topics = (v: unknown) => [...new Set(list(v).flatMap((k) => getTopic(k)?.key ?? []))];
  const source = (s: unknown) => {
    const { label, url } = record(s);
    return typeof label === "string" && typeof url === "string" && url.startsWith("https://") ? [{ label, url }] : [];
  };
  return {
    level: LEVELS.find((l) => l.key === r.level)?.key ?? "beginner",
    plan: topics(r.plan),
    explored: Object.fromEntries(
      Object.entries(record(r.explored))
        .filter(([k]) => getTopic(k))
        .map(([k, v]) => [k, { count: num(record(v).count), last: num(record(v).last) }]),
    ),
    bookmarks: list(r.bookmarks).filter((b): b is string => typeof b === "string" && ORGAN_BASES.includes(b)),
    lessons: Object.fromEntries(
      Object.entries(record(r.lessons)).flatMap(([k, v]) => {
        const l = record(v);
        return typeof l.title === "string" ? [[k, { title: l.title, topic: getTopic(l.topic)?.key ?? null, at: num(l.at) }]] : [];
      }),
    ),
    attempts: list(r.attempts).flatMap((v) => {
      const a = record(v);
      const t = getTopic(a.topic);
      const total = num(a.total);
      return t && total > 0 ? [{ topic: t.key, total, correct: Math.min(total, Math.max(0, num(a.correct))), at: num(a.at) }] : [];
    }),
    notes: list(r.notes).flatMap((v): Note[] => {
      const n = record(v);
      if (typeof n.id !== "string" || typeof n.title !== "string" || typeof n.body !== "string") return [];
      return [
        {
          id: n.id,
          title: n.title,
          body: n.body,
          system: typeof n.system === "string" && Object.hasOwn(SYSTEM_BY_ID, n.system) ? (n.system as SystemId) : null,
          topic: getTopic(n.topic)?.key ?? null,
          origin: (["mine", "ai", "demo", "summary"] as const).find((o) => o === n.origin) ?? "mine",
          sources: list(n.sources).flatMap(source),
          createdAt: num(n.createdAt),
          updatedAt: num(n.updatedAt),
        },
      ];
    }),
  };
}
