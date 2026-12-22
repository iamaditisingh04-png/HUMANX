import { readRecord } from "@/features/learning/record";
import { readArena } from "@/features/challenge-arena/record";
import { validateEvent, type LearningEvent } from "./events";

/**
 * Turns the progress HUMANX kept before accounts existed into events, once. Only records that
 * carry a real date are imported: an event with an invented time would distort streaks and the
 * revision schedule. (Dissection and Pathology Lab progress has no dates; it stays where it is.)
 * Ids are derived from the record itself, so importing twice adds nothing.
 */
function stableId(seed: string): string {
  // Two 64-bit FNV-1a hashes → 128 bits, formatted as a version-8 UUID.
  let a = 0xcbf29ce484222325n;
  let b = 0x84222325cbf29ce4n;
  const p = 0x100000001b3n;
  for (let i = 0; i < seed.length; i++) {
    const c = BigInt(seed.charCodeAt(i));
    a = ((a ^ c) * p) & 0xffffffffffffffffn;
    b = ((b ^ (c + 7n)) * p) & 0xffffffffffffffffn;
  }
  const h = a.toString(16).padStart(16, "0") + b.toString(16).padStart(16, "0");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-${((parseInt(h[16], 16) & 3) | 8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export function historyEvents(learningRaw: unknown, arenaRaw: unknown, now = Date.now()): LearningEvent[] {
  const out: LearningEvent[] = [];
  const add = (seed: string, e: Record<string, unknown>) => {
    const v = validateEvent({ ...e, id: stableId(seed) }, now);
    if (!("error" in v)) out.push(v);
  };
  const learning = readRecord(learningRaw);
  for (const [key, v] of Object.entries(learning.explored)) if (v.last) add(`explored:${key}:${v.last}`, { kind: "explored", ref: key, world: "explorer", at: v.last });
  for (const a of learning.attempts) if (a.total > 0) add(`quiz:${a.topic}:${a.at}`, { kind: "quiz_completed", ref: a.topic, score: a.correct / a.total, world: "intelligence", at: a.at });
  for (const [id, l] of Object.entries(learning.lessons)) {
    if (id.startsWith("tour:") && l.at) add(`lesson:${id}:${l.at}`, { kind: "tour_completed", ref: id.slice(5), world: "explorer", at: l.at });
  }
  const arena = readArena(arenaRaw);
  for (const t of arena.attempts) {
    t.answers.forEach((a, i) => {
      if (a.ok !== null) add(`arena:${t.id}:${i}`, { kind: "answered", ref: a.q, correct: a.ok, world: "arena", at: t.at });
    });
  }
  return out;
}

const DONE = "humanx-events-imported";
/** Imports once per device. */
export function importOnce(): LearningEvent[] {
  try {
    if (localStorage.getItem(DONE)) return [];
    const parse = (k: string) => {
      const raw = JSON.parse(localStorage.getItem(k) ?? "null");
      return raw && typeof raw === "object" && "state" in raw ? raw.state : raw;
    };
    const events = historyEvents(parse("humanx-learning"), parse("humanx-arena"));
    localStorage.setItem(DONE, String(Date.now()));
    return events;
  } catch {
    return [];
  }
}
