import type { AnatomyVariant, SystemId } from "@/types/anatomy";
import { SYSTEM_BY_ID } from "@/data/systems";
import { BADGES, type BadgeId } from "./achievements";
import { getQuestion } from "./bank/all";
import { dayKey, grade, is3D, MODES, readGiven, roundFor, STAGE_PASS, TIMED_MS, type Given, type Mode, type Seen, type Setup } from "./engine";
import { answerXp, BONUS_MIN, DAILY_XP, FINISH_XP, PERFECT_XP } from "./scoring";
import { CATEGORIES, DIFFICULTIES, type ArenaQuestion, type Category, type Difficulty } from "./types";

/** `ok` is null when a 3D question was skipped because the model could not be shown. */
export interface Answer {
  q: string;
  ok: boolean | null;
  given: Given;
  xp: number;
}

/** A challenge in progress. Saved after every step, so it survives leaving or reloading the page. */
export interface Run {
  id: string;
  mode: Mode;
  difficulty: Difficulty | null;
  category: Category | null;
  system: SystemId | null;
  stage: number;
  /** Local day it was started, which decides the questions of a Daily Challenge. */
  day: string;
  ids: string[];
  /** Position in `ids`. Answered already when `answers` is longer than this. */
  at: number;
  answers: Answer[];
  /** Time spent with a question open. Reading explanations and pauses don't count. */
  ms: number;
  xp: number;
  badges: BadgeId[];
}

export interface Attempt extends Pick<Run, "id" | "mode" | "difficulty" | "category" | "system" | "stage" | "answers" | "ms" | "xp" | "badges"> {
  at: number;
  right: number;
  /** Questions answered; skipped and unreached ones are left out. */
  total: number;
  bonuses: { label: string; xp: number }[];
  /** Beat an earlier score in the same mode and level. */
  best: boolean;
}

export interface ArenaRecord {
  xp: number;
  seen: Seen;
  attempts: Attempt[];
  totals: { started: number; finished: number; ms: number; perfect: number; fast: number };
  best: Record<string, { right: number; total: number; ms: number; at: number }>;
  /** Mastery stages passed per system, 0–3. */
  stages: Partial<Record<SystemId, number>>;
  /** Days with a finished challenge. */
  days: string[];
  daily: Record<string, { right: number; total: number }>;
  badges: Partial<Record<BadgeId, number>>;
  run: Run | null;
}

export const EMPTY_RECORD: ArenaRecord = { xp: 0, seen: {}, attempts: [], totals: { started: 0, finished: 0, ms: 0, perfect: 0, fast: 0 }, best: {}, stages: {}, days: [], daily: {}, badges: {}, run: null };
const KEEP = { attempts: 60, days: 400, daily: 60 };

export const bestKey = (a: Pick<Run, "mode" | "difficulty" | "system" | "stage">) => (a.mode === "mastery" ? `mastery:${a.system}:${a.stage}` : `${a.mode}:${a.difficulty ?? "mixed"}`);
export const questionAt = (r: Run): ArenaQuestion | null => getQuestion(r.ids[r.at]);
export const answered = (r: Run) => r.answers.length > r.at;
/** The clock ran out, or every question has been dealt with. */
export const isOver = (r: Run) => (r.mode === "timed" && r.ms >= TIMED_MS) || (answered(r) && r.at + 1 >= r.ids.length);

/** Starts a challenge, replacing any unfinished one. Returns null when there is nothing to ask. */
export function startRun(rec: ArenaRecord, setup: Setup, id: string, now: Date, body?: AnatomyVariant): ArenaRecord | null {
  const day = dayKey(now);
  const stage = setup.stage ?? 0;
  // A stage opens only when the ones before it have been passed.
  if (setup.mode === "mastery" && (!setup.system || stage > (rec.stages[setup.system] ?? 0))) return null;
  const ids = roundFor(setup, id, rec.seen, day, body).map((q) => q.id);
  if (!ids.length) return null;
  const difficulty = setup.mode === "mastery" ? DIFFICULTIES[stage].key : setup.mode === "daily" || setup.mode === "review" || setup.mode === "focus" ? null : setup.difficulty;
  const run: Run = { id, mode: setup.mode, difficulty, category: setup.category ?? null, system: setup.system ?? null, stage, day, ids, at: 0, answers: [], ms: 0, xp: 0, badges: [] };
  return { ...rec, run, totals: { ...rec.totals, started: rec.totals.started + 1 } };
}

/** Unlocks whatever the record now meets. Already unlocked achievements keep their date. */
function award(rec: ArenaRecord, at: number): { rec: ArenaRecord; won: BadgeId[] } {
  const won = BADGES.filter((b) => !rec.badges[b.id] && b.progress(rec) >= b.goal).map((b) => b.id);
  return won.length ? { rec: { ...rec, badges: { ...rec.badges, ...Object.fromEntries(won.map((b) => [b, at])) } }, won } : { rec, won };
}

/** Records the answer to the open question: score, XP, history and achievements. */
export function answerRun(rec: ArenaRecord, given: Given, now: number, skip = false): ArenaRecord {
  const run = rec.run;
  const q = run && questionAt(run);
  if (!run || !q || answered(run) || (run.mode === "timed" && run.ms >= TIMED_MS)) return rec;
  if (skip) return is3D(q) ? { ...rec, run: { ...run, answers: [...run.answers, { q: q.id, ok: null, given: null, xp: 0 }] } } : rec;
  const ok = grade(q, given);
  const was = rec.seen[q.id];
  const xp = ok ? answerXp(q.difficulty, !!was?.right) : 0;
  const next: ArenaRecord = {
    ...rec,
    xp: rec.xp + xp,
    seen: { ...rec.seen, [q.id]: { right: (was?.right ?? 0) + (ok ? 1 : 0), wrong: (was?.wrong ?? 0) + (ok ? 0 : 1), last: now, ok } },
    run: { ...run, xp: run.xp + xp, answers: [...run.answers, { q: q.id, ok, given, xp }] },
  };
  const { rec: out, won } = award(next, now);
  return won.length ? { ...out, run: { ...out.run!, badges: [...out.run!.badges, ...won] } } : out;
}

export function nextQuestion(rec: ArenaRecord): ArenaRecord {
  const run = rec.run;
  return run && answered(run) && run.at + 1 < run.ids.length ? { ...rec, run: { ...run, at: run.at + 1 } } : rec;
}

export function addTime(rec: ArenaRecord, ms: number): ArenaRecord {
  const run = rec.run;
  if (!run || ms <= 0) return rec;
  const total = run.mode === "timed" ? Math.min(TIMED_MS, run.ms + ms) : run.ms + ms;
  return { ...rec, run: { ...run, ms: Math.round(total) } };
}

/** Closes a finished challenge: bonuses, bests, mastery, streak day and achievements. */
export function finishRun(rec: ArenaRecord, now: Date): ArenaRecord {
  const run = rec.run;
  if (!run || !isOver(run)) return rec;
  const at = now.getTime();
  const scored = run.answers.filter((a) => a.ok !== null);
  const right = scored.filter((a) => a.ok).length;
  const total = scored.length;
  // Nothing was answered: it ends, but it is not an achievement to record.
  if (!total) return { ...rec, run: null };

  // Half right at least, so that asking to be shown every answer earns nothing.
  const full = total >= BONUS_MIN && right * 2 >= total && run.mode !== "review" && run.mode !== "focus";
  const perfect = full && right === total && total === run.answers.length;
  const firstDaily = full && run.mode === "daily" && !rec.daily[run.day];
  const bonuses = [full && { label: "Challenge finished", xp: FINISH_XP }, perfect && { label: "Every answer right", xp: PERFECT_XP }, firstDaily && { label: "Daily Challenge", xp: DAILY_XP }].filter((b) => !!b);
  const bonus = bonuses.reduce((n, b) => n + b.xp, 0);

  const key = bestKey(run);
  const was = rec.best[key];
  const better = !was || right > was.right || (right === was.right && (total < was.total || (total === was.total && run.ms < was.ms)));
  const ranked = run.mode !== "review" && run.mode !== "focus";
  const stages = run.mode === "mastery" && run.system && right >= STAGE_PASS ? { ...rec.stages, [run.system]: Math.max(rec.stages[run.system] ?? 0, run.stage + 1) } : rec.stages;
  const day = dayKey(now);
  const next: ArenaRecord = {
    ...rec,
    run: null,
    xp: rec.xp + bonus,
    totals: {
      started: rec.totals.started,
      finished: rec.totals.finished + 1,
      ms: rec.totals.ms + run.ms,
      perfect: rec.totals.perfect + (perfect ? 1 : 0),
      fast: rec.totals.fast + (run.mode === "timed" && right >= 10 && right / total >= 0.8 ? 1 : 0),
    },
    best: ranked && better ? { ...rec.best, [key]: { right, total, ms: run.ms, at } } : rec.best,
    stages,
    days: rec.days.includes(day) ? rec.days : [...rec.days, day].sort().slice(-KEEP.days),
    daily: firstDaily ? Object.fromEntries([...Object.entries(rec.daily), [run.day, { right, total }]].sort().slice(-KEEP.daily)) : rec.daily,
  };
  const { rec: out, won } = award(next, at);
  const attempt: Attempt = {
    id: run.id, mode: run.mode, difficulty: run.difficulty, category: run.category, system: run.system, stage: run.stage, answers: run.answers, ms: run.ms,
    xp: run.xp + bonus, badges: [...run.badges, ...won], at, right, total, bonuses, best: ranked && better && !!was,
  };
  return { ...out, attempts: [...out.attempts, attempt].slice(-KEEP.attempts) };
}

/* ---- Reading a saved record. Anything damaged or from another version is dropped, never trusted. ---- */

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const num = (v: unknown, max = Number.MAX_SAFE_INTEGER) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.min(v, max) : 0);
const whole = (v: unknown, max?: number) => Math.floor(num(v, max));
const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const badgeIds = new Set<string>(BADGES.map((b) => b.id));

function readAnswers(v: unknown): Answer[] {
  return list(v).flatMap((x) => {
    const a = obj(x);
    const q = getQuestion(a.q);
    return q ? [{ q: q.id, ok: a.ok === null ? null : a.ok === true, given: readGiven(q, a.given), xp: whole(a.xp, 20) }] : [];
  });
}
function readCommon(v: unknown) {
  const r = obj(v);
  if (typeof r.id !== "string" || typeof r.mode !== "string" || !Object.hasOwn(MODES, r.mode)) return null;
  return {
    id: r.id,
    mode: r.mode as Mode,
    difficulty: DIFFICULTIES.find((d) => d.key === r.difficulty)?.key ?? null,
    category: CATEGORIES.find((c) => c.key === r.category)?.key ?? null,
    system: typeof r.system === "string" && Object.hasOwn(SYSTEM_BY_ID, r.system) ? (r.system as SystemId) : null,
    stage: whole(r.stage, 2),
    answers: readAnswers(r.answers),
    ms: whole(r.ms),
    xp: whole(r.xp),
    badges: list(r.badges).filter((b): b is BadgeId => typeof b === "string" && badgeIds.has(b)),
  };
}
function readRun(v: unknown): Run | null {
  const common = readCommon(v);
  const r = obj(v);
  if (!common || !isDay(r.day)) return null;
  const ids = list(r.ids);
  const at = whole(r.at);
  // A run whose questions no longer exist can't be continued fairly.
  if (!ids.length || !ids.every((id) => getQuestion(id)) || at >= ids.length) return null;
  const fits = common.answers.length === list(r.answers).length && (common.answers.length === at || common.answers.length === at + 1) && common.answers.every((a, i) => a.q === ids[i]);
  return fits ? { ...common, day: r.day, ids: ids as string[], at } : null;
}
function readAttempt(v: unknown): Attempt[] {
  const common = readCommon(v);
  if (!common) return [];
  const r = obj(v);
  const scored = common.answers.filter((a) => a.ok !== null);
  if (!scored.length) return [];
  const bonuses = list(r.bonuses).flatMap((b) => (typeof obj(b).label === "string" ? [{ label: obj(b).label as string, xp: whole(obj(b).xp) }] : []));
  return [{ ...common, at: num(r.at), right: scored.filter((a) => a.ok).length, total: scored.length, bonuses, best: r.best === true }];
}

export function readArena(saved: unknown): ArenaRecord {
  const s = obj(saved);
  const t = obj(s.totals);
  const finished = whole(t.finished);
  return {
    xp: whole(s.xp),
    seen: Object.fromEntries(
      Object.entries(obj(s.seen)).flatMap(([id, v]) => {
        const x = obj(v);
        const right = whole(x.right);
        const wrong = whole(x.wrong);
        return getQuestion(id) && right + wrong > 0 ? [[id, { right, wrong, last: num(x.last), ok: x.ok === true && right > 0 }]] : [];
      }),
    ),
    attempts: list(s.attempts).flatMap(readAttempt).slice(-KEEP.attempts),
    totals: { started: Math.max(finished, whole(t.started)), finished, ms: num(t.ms), perfect: whole(t.perfect, finished), fast: whole(t.fast, finished) },
    best: Object.fromEntries(
      Object.entries(obj(s.best)).flatMap(([k, v]) => {
        const b = obj(v);
        const total = whole(b.total);
        return total ? [[k, { right: whole(b.right, total), total, ms: num(b.ms), at: num(b.at) }]] : [];
      }),
    ),
    stages: Object.fromEntries(Object.entries(obj(s.stages)).flatMap(([k, v]) => (Object.hasOwn(SYSTEM_BY_ID, k) && whole(v) ? [[k, whole(v, 3)]] : []))),
    days: [...new Set(list(s.days).filter(isDay))].sort(),
    daily: Object.fromEntries(Object.entries(obj(s.daily)).flatMap(([k, v]) => (isDay(k) && whole(obj(v).total) ? [[k, { right: whole(obj(v).right, whole(obj(v).total)), total: whole(obj(v).total) }]] : []))),
    badges: Object.fromEntries(Object.entries(obj(s.badges)).filter(([k, v]) => badgeIds.has(k) && num(v) > 0)) as ArenaRecord["badges"],
    run: readRun(s.run),
  };
}
