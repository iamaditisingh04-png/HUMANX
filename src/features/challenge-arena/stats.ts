import type { SystemId } from "@/types/anatomy";
import { SYSTEM_BY_ID } from "@/data/systems";
import { getTopic, type TopicKey } from "@/data/topics";
import { BANK, getQuestion } from "./bank/all";
import { dayKey } from "./engine";
import type { ArenaRecord, Attempt } from "./record";
import { CATEGORIES, type ArenaQuestion } from "./types";

/** Answers needed before a system is called strong or weak. Fewer would be guesswork. */
export const ENOUGH = 5;

export interface Tally<K extends string = string> {
  key: K;
  label: string;
  answers: number;
  right: number;
  /** 0–100, null before the first answer. */
  accuracy: number | null;
  /** Different questions answered right at least once, and how many there are. */
  known: number;
  size: number;
}

function tally<K extends string>(r: ArenaRecord, key: K, label: string, fits: (q: ArenaQuestion) => boolean): Tally<K> {
  const qs = BANK.filter(fits);
  let right = 0;
  let wrong = 0;
  let known = 0;
  for (const q of qs) {
    const s = r.seen[q.id];
    if (!s) continue;
    right += s.right;
    wrong += s.wrong;
    if (s.right) known++;
  }
  const answers = right + wrong;
  return { key, label, answers, right, accuracy: answers ? Math.round((right / answers) * 100) : null, known, size: qs.length };
}

export const ARENA_SYSTEMS = [...new Set(BANK.map((q) => q.system))].sort((a, b) => SYSTEM_BY_ID[a].name.localeCompare(SYSTEM_BY_ID[b].name)) as SystemId[];
export const bySystem = (r: ArenaRecord) => ARENA_SYSTEMS.map((s) => tally(r, s, SYSTEM_BY_ID[s].name, (q) => q.system === s));
export const byCategory = (r: ArenaRecord) => CATEGORIES.map((c) => tally(r, c.key, c.label, (q) => q.category === c.key));

export function overview(r: ArenaRecord) {
  const all = tally(r, "all", "All", () => true);
  const systems = bySystem(r).filter((s) => s.answers >= ENOUGH);
  const ranked = [...systems].sort((a, b) => b.accuracy! - a.accuracy! || b.answers - a.answers);
  // A challenge that is still open hasn't been completed or given up yet.
  const closed = r.totals.started - (r.run ? 1 : 0);
  return {
    ...all,
    strongest: ranked.filter((s) => s.accuracy! >= 70).slice(0, 3),
    weakest: ranked.filter((s) => s.accuracy! < 70).reverse().slice(0, 3),
    completion: closed > 0 ? Math.min(100, Math.round((r.totals.finished / closed) * 100)) : null,
  };
}

/** Days in a row with a finished challenge, up to today. Today can still be open. */
export function streak(days: readonly string[], now: Date): number {
  const have = new Set(days);
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!have.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (have.has(dayKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

/** Questions whose latest answer was wrong, newest first. */
export const missed = (r: ArenaRecord): string[] =>
  Object.entries(r.seen)
    .filter(([, s]) => !s.ok)
    .sort((a, b) => b[1].last - a[1].last)
    .map(([id]) => id);

/** Topics behind the wrong answers of one challenge, most missed first. */
export function toRevise(a: Attempt): { key: TopicKey; title: string; misses: number }[] {
  const n = new Map<TopicKey, number>();
  for (const x of a.answers) {
    const q = x.ok === false ? getQuestion(x.q) : null;
    if (q) n.set(q.topic, (n.get(q.topic) ?? 0) + 1);
  }
  return [...n].sort((x, y) => y[1] - x[1]).map(([key, misses]) => ({ key, title: getTopic(key)?.title ?? key, misses }));
}

export type Suggestion = { kind: "review" } | { kind: "stage"; system: SystemId; stage: number } | { kind: "harder" } | { kind: "system"; system: SystemId } | { kind: "explorer" };

/** What to do next, from what actually happened. */
export function suggest(r: ArenaRecord, a: Attempt): Suggestion {
  if (a.answers.filter((x) => x.ok === false).length >= 2 && a.mode !== "review") return { kind: "review" };
  if (a.mode === "mastery" && a.system && (r.stages[a.system] ?? 0) < 3) return { kind: "stage", system: a.system, stage: r.stages[a.system] ?? 0 };
  const weak = overview(r).weakest[0];
  if (weak) return { kind: "system", system: weak.key as SystemId };
  if ((a.mode === "quick" || a.mode === "explorer" || a.mode === "timed") && a.difficulty && a.difficulty !== "advanced" && a.total >= ENOUGH && a.right / a.total >= 0.8) return { kind: "harder" };
  return a.mode === "explorer" ? { kind: "system", system: ARENA_SYSTEMS.find((s) => (r.stages[s] ?? 0) < 3) ?? ARENA_SYSTEMS[0] } : { kind: "explorer" };
}
