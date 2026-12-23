import type { TopicKey } from "@/data/topics";
import type { AnatomyVariant, SystemId } from "@/types/anatomy";
import { ORGANS } from "@/data/organs";
import { AVAILABLE_VARIANTS, variantsWith } from "@/lib/modelConfig";
import { gradeShort } from "@/features/learning/quiz";
import { BANK } from "./bank/all";
import { seeded, shuffle } from "./bank/build";
import { DIFFICULTIES, type ArenaQuestion, type Category, type Difficulty, type QuestionType } from "./types";

export type Mode = "quick" | "explorer" | "timed" | "mastery" | "clinical" | "daily" | "review" | "focus";

export interface ModeInfo {
  key: Mode;
  title: string;
  about: string;
  /** "8 questions", "2 minutes". */
  length: string;
  size: number;
}
export const TIMED_MS = 120_000;
export const MODES: Record<Mode, ModeInfo> = {
  quick: { key: "quick", title: "Quick Play", about: "A short mixed round. Pick a subject and a level, and see the explanation after every answer.", length: "8 questions", size: 8 },
  explorer: { key: "explorer", title: "Anatomy Explorer", about: "Work on the 3D body. Name the structure that lights up, or find the one you are asked for.", length: "8 structures", size: 8 },
  timed: { key: "timed", title: "Timed Challenge", about: "Answer as many as you can in two minutes. The clock stops while you read an explanation.", length: "2 minutes", size: 40 },
  mastery: { key: "mastery", title: "System Mastery", about: "Take one body system through three stages, from the basics to fine detail. Four of five right opens the next stage.", length: "3 stages of 5", size: 5 },
  clinical: { key: "clinical", title: "Clinical Reasoning", about: "Read a short fictional case and work out which structure or mechanism explains it.", length: "5 cases", size: 5 },
  daily: { key: "daily", title: "Daily Challenge", about: "Six questions picked by today’s date, the same for everyone.", length: "6 questions", size: 6 },
  review: { key: "review", title: "Revision round", about: "The questions you missed, once more.", length: "Your missed questions", size: 10 },
  focus: { key: "focus", title: "Structure practice", about: "The Arena's questions about one structure, opened from wherever you were studying it.", length: "Up to 10 questions", size: 10 },
};
/** Right answers out of five that open the next mastery stage. */
export const STAGE_PASS = 4;

export const is3D = (q: ArenaQuestion) => q.type === "identify" || q.type === "find";

/** Bodies on which a question can be shown: a 3D question needs everything it points at and frames. */
export const bodiesFor = (q: ArenaQuestion): AnatomyVariant[] => (q.type === "identify" || q.type === "find" ? variantsWith([...q.target, ...q.frame]) : AVAILABLE_VARIANTS);

/** What a student answered. Null means "I don't know". */
export type Given = string | string[] | null;

/** What each question has been answered with before, as kept in the record. */
export type Seen = Record<string, { right: number; wrong: number; last: number; ok: boolean }>;

/** Local calendar day, "2026-12-20". */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Picks questions: unseen ones first, then missed ones, then the rest. Spreads question types,
 * topics and structures, and never asks the same idea twice. The same seed and history always
 * give the same round.
 */
export function pick(pool: readonly ArenaQuestion[], size: number, seed: string, seen: Seen = {}): ArenaQuestion[] {
  const rng = seeded(seed);
  const rank = (q: ArenaQuestion) => (!seen[q.id] ? 0 : seen[q.id].ok ? 2 : 1);
  const ordered = [0, 1, 2].flatMap((r) => shuffle(pool.filter((q) => rank(q) === r), rng));
  const out: ArenaQuestion[] = [];
  const ideas = new Set<string>();
  const count = (f: (q: ArenaQuestion) => boolean) => out.filter(f).length;
  // Each pass relaxes one rule, so small pools still fill the round.
  const passes: ((q: ArenaQuestion) => boolean)[] = [
    (q) => count((x) => x.type === q.type) < Math.ceil(size / 3) && !count((x) => x.topic === q.topic) && (!q.structure || !count((x) => x.structure === q.structure)),
    (q) => count((x) => x.type === q.type) < Math.ceil(size / 2) && count((x) => x.topic === q.topic) < 2,
    () => true,
  ];
  for (const fits of passes)
    for (const q of ordered) {
      if (out.length >= size) return out;
      if (ideas.has(q.idea) || !fits(q)) continue;
      ideas.add(q.idea);
      out.push(q);
    }
  return out;
}

export interface Setup {
  mode: Mode;
  /** Null mixes all levels. Ignored by mastery (the stage sets it) and daily. */
  difficulty: Difficulty | null;
  category?: Category | null;
  system?: SystemId | null;
  /** Mastery stage, 0–2. */
  stage?: number;
  /** Question ids for a revision round. */
  ids?: string[];
  /** The structure or system a practice round is about. */
  topic?: TopicKey | null;
}

/** Everything a mode may ask with these settings. */
export function poolFor(s: Setup): ArenaQuestion[] {
  const level = (q: ArenaQuestion) => !s.difficulty || q.difficulty === s.difficulty;
  const any = (...t: QuestionType[]) => (q: ArenaQuestion) => t.includes(q.type);
  switch (s.mode) {
    case "quick":
      return BANK.filter((q) => level(q) && (!s.category || q.category === s.category) && (!s.system || q.system === s.system));
    case "explorer":
      return BANK.filter((q) => level(q) && is3D(q));
    case "timed":
      // Only questions that can be read and answered in a few seconds.
      return BANK.filter((q) => level(q) && any("choice", "truefalse")(q) && q.category !== "clinical");
    case "mastery":
      return BANK.filter((q) => q.system === s.system && q.difficulty === DIFFICULTIES[s.stage ?? 0].key);
    case "clinical":
      return BANK.filter((q) => level(q) && q.category === "clinical");
    case "daily":
      return [...BANK];
    case "review":
      return BANK.filter((q) => s.ids?.includes(q.id));
    case "focus":
      return s.topic ? BANK.filter((q) => q.topic === s.topic) : [];
  }
}

/** Two questions per level, from the date alone: progress never changes them. */
export function dailyQuestions(day: string): ArenaQuestion[] {
  const out: ArenaQuestion[] = [];
  for (const d of DIFFICULTIES) {
    const ideas = new Set(out.map((q) => q.idea));
    const systems = new Set(out.map((q) => q.system));
    const pool = BANK.filter((q) => q.difficulty === d.key && bodiesFor(q).length === AVAILABLE_VARIANTS.length && !ideas.has(q.idea) && !systems.has(q.system));
    out.push(...pick(pool, 2, `daily-${day}-${d.key}`));
  }
  return out;
}

/**
 * Mixed rounds stay on the body that is open (`body`). Rounds about one subject, and revision, may
 * need the other one; the Arena then opens it for that question. The daily challenge works on both.
 */
export function roundFor(s: Setup, seed: string, seen: Seen, day: string, body?: AnatomyVariant): ArenaQuestion[] {
  if (s.mode === "daily") return dailyQuestions(day);
  const { size } = MODES[s.mode];
  if (s.mode === "review" || s.mode === "focus") return shuffle(poolFor(s), seeded(seed)).slice(0, size);
  const pool = poolFor(s);
  const here = body && (s.mode === "explorer" || (s.mode === "quick" && !s.system)) ? pool.filter((q) => bodiesFor(q).includes(body)) : pool;
  return pick(here, size, seed, seen);
}

/** Choices in the order they are shown. The same seed always gives the same order. */
export function choicesFor(q: ArenaQuestion, seed: string): string[] {
  const rng = seeded(`${seed}-${q.id}`);
  switch (q.type) {
    case "choice":
    case "identify":
      return shuffle(q.options, rng);
    case "truefalse":
      return ["True", "False"];
    case "match":
      return shuffle(q.pairs.map((p) => p.right), rng);
    case "order": {
      const mixed = shuffle(q.steps, rng);
      // Never hand over the answer by chance.
      return mixed.every((s, i) => s === q.steps[i]) ? [...mixed.slice(1), mixed[0]] : mixed;
    }
    default:
      return [];
  }
}

export function grade(q: ArenaQuestion, given: Given): boolean {
  if (given === null) return false;
  switch (q.type) {
    case "choice":
    case "identify":
      return given === q.options[0];
    case "truefalse":
      return given === (q.answer ? "True" : "False");
    case "find":
      return typeof given === "string" && q.target.includes(given);
    case "match":
      return Array.isArray(given) && q.pairs.length === given.length && q.pairs.every((p, i) => p.right === given[i]);
    case "order":
      return Array.isArray(given) && q.steps.length === given.length && q.steps.every((s, i) => s === given[i]);
    case "short":
      return typeof given === "string" && gradeShort(given, q.accepted);
  }
}

const organName = (id: string) => ORGANS[id]?.name ?? "another structure";

/** The right answer in words. */
export function answerText(q: ArenaQuestion): string {
  switch (q.type) {
    case "choice":
    case "identify":
      return q.options[0];
    case "truefalse":
      return q.answer ? "True" : "False";
    case "find":
      return q.target.map(organName).join(" or ");
    case "match":
      return q.pairs.map((p) => `${p.left}: ${p.right}`).join("; ");
    case "order":
      return q.steps.map((s, i) => `${i + 1}. ${s}`).join(" ");
    case "short":
      return q.accepted[0];
  }
}

/** What the student answered, in words. */
export function givenText(q: ArenaQuestion, given: Given): string {
  if (given === null || given === "") return "No answer";
  if (q.type === "find") return organName(String(given));
  if (Array.isArray(given)) return q.type === "match" ? q.pairs.map((p, i) => `${p.left}: ${given[i] ?? "no match"}`).join("; ") : given.map((s, i) => `${i + 1}. ${s}`).join(" ");
  return given;
}

/** Keeps only an answer that the question could actually have been given. Used by the server and the saved record. */
export function readGiven(q: ArenaQuestion, raw: unknown): Given {
  if (Array.isArray(raw)) {
    const allowed = q.type === "match" ? q.pairs.map((p) => p.right) : q.type === "order" ? q.steps : [];
    return raw.length === allowed.length && raw.every((x) => allowed.includes(x)) ? (raw as string[]) : null;
  }
  if (typeof raw !== "string") return null;
  if (q.type === "choice" || q.type === "identify") return q.options.includes(raw) ? raw : null;
  if (q.type === "truefalse") return raw === "True" || raw === "False" ? raw : null;
  if (q.type === "find") return Object.hasOwn(ORGANS, raw) ? raw : null;
  return q.type === "short" ? raw.slice(0, 60) : null;
}
