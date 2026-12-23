import type { SystemId } from "@/types/anatomy";
import { DISEASE_PROFILES, getProfile, inSentence, type DiseaseProfile } from "@/data/diseaseProfiles";
import { FACTS } from "@/data/facts";
import { ORGANS } from "@/data/organs";
import { bookshelfUrl, PATHOLOGY } from "@/data/pathology";
import { SYSTEM_BY_ID } from "@/data/systems";
import { baseLower, baseName, baseOf, getTopic, membersOfBase, ORGAN_BASES, simSystem, type Topic, type TopicKey } from "@/data/topics";
import { covering, FINDABLE, frameFor } from "@/features/dissection/content/questions";
import { notesFor } from "@/features/dissection/content/structures";
import { SIM_BY_ID, SIMS } from "@/features/living-human/content";
import type { SourceLink, TutorLevel } from "@/features/ai-tutor/types";

/**
 * Quizzes built from HUMANX's own sourced content: structure facts (data/facts.ts), Living Human
 * lessons and Pathology Lab entries. Every answer and explanation is text that already exists
 * there, so nothing is made up here. The live AI can also write quizzes (lib/tutor/quiz.ts); both
 * produce this same shape.
 */
export type QuizQuestion = { topic: TopicKey; explain: string; source?: SourceLink } & (
  | { type: "choice"; q: string; options: string[]; answer: number }
  | { type: "truefalse"; q: string; answer: boolean }
  | { type: "match"; q: string; pairs: { left: string; right: string }[]; shuffled: string[] }
  | { type: "short"; q: string; accepted: string[]; reference: string }
  | { type: "find"; q: string; target: string[]; hide: string[]; frame: string[] }
);
export type QuizType = QuizQuestion["type"];

export const TYPE_LABEL: Record<QuizType, string> = {
  choice: "Multiple choice",
  truefalse: "True or false",
  match: "Match",
  short: "Short answer",
  find: "Find it in 3D",
};

export interface Quiz {
  topic: TopicKey;
  title: string;
  /** "built-in" = assembled from HUMANX content; "ai" = written by the live AI. */
  origin: "built-in" | "ai";
  questions: QuizQuestion[];
}

export type Rng = () => number;

function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const sourceOf = (base: string): SourceLink | undefined => {
  const s = notesFor(membersOfBase(base)[0])?.source;
  return s && { label: s.title, url: s.url };
};
const diseaseSource = (d: DiseaseProfile): SourceLink => ({ label: `StatPearls: ${PATHOLOGY[d.id].bookshelf.title}`, url: bookshelfUrl(PATHOLOGY[d.id].bookshelf.id) });

const plural = (base: string) => ["uterine_ligaments", "teeth", "lung", "kidney", "forearm_bones", "hand_bones", "foot_bones", "tibia_fibula"].includes(base);
/** "The femur is the structure …" style sentence that names the answer. */
const reveal = (base: string) => `${plural(base) ? "These are" : "This is"} the ${baseLower(base)}. ${notesFor(membersOfBase(base)[0])?.beginner ?? ""}`.trim();
const firstSentence = (s: string) => /^.*?[.!?](?=\s|$)/.exec(s)?.[0] ?? s;

const systemOf = (base: string) => ORGANS[membersOfBase(base)[0]].system;

/** Wrong answers: neighbours from the same system first, because they are the useful mistakes. */
function others(base: string, n: number, rng: Rng, avoid: (b: string) => boolean = () => false): string[] {
  const pool = ORGAN_BASES.filter((b) => b !== base && FACTS[b] && !avoid(b));
  const near = shuffle(pool.filter((b) => systemOf(b) === systemOf(base)), rng).slice(0, n - 1);
  const far = shuffle(pool.filter((b) => !near.includes(b)), rng);
  return [...near, ...far].slice(0, n);
}

function choice(base: string, rng: Rng): QuizQuestion {
  const options = shuffle([base, ...others(base, 3, rng)], rng);
  return { type: "choice", topic: `organ:${base}`, q: `Which structure is this? “${FACTS[base].clue}.”`, options: options.map(baseName), answer: options.indexOf(base), explain: reveal(base), source: sourceOf(base) };
}

/** Identify by position. Structures mentioned in the description can't be wrong answers. */
function position(base: string, rng: Rng): QuizQuestion {
  const text = notesFor(membersOfBase(base)[0])!.relations;
  const mentioned = (b: string) => text.toLowerCase().includes(baseLower(b).replace(/s$/, "")) || systemOf(b) === systemOf(base);
  const options = shuffle([base, ...shuffle(ORGAN_BASES.filter((b) => b !== base && FACTS[b] && !mentioned(b)), rng).slice(0, 3)], rng);
  return { type: "choice", topic: `organ:${base}`, q: `Identify the structure from its position. “${text}”`, options: options.map(baseName), answer: options.indexOf(base), explain: reveal(base), source: sourceOf(base) };
}

function find(base: string, loaded: readonly string[]): QuizQuestion | null {
  const target = membersOfBase(base).filter((id) => loaded.includes(id));
  if (!target.length || !target.every((id) => FINDABLE.includes(id))) return null;
  const hide = [...new Set(target.flatMap(covering))].filter((id) => loaded.includes(id) && !target.includes(id));
  return { type: "find", topic: `organ:${base}`, q: `Find this structure on the model: “${FACTS[base].clue}.”`, target, hide, frame: frameFor(target[0]).filter((id) => loaded.includes(id)), explain: reveal(base), source: sourceOf(base) };
}

function truth(base: string, isTrue: boolean): QuizQuestion {
  const note = notesFor(membersOfBase(base)[0])!;
  return isTrue
    ? { type: "truefalse", topic: `organ:${base}`, q: firstSentence(note.beginner), answer: true, explain: note.beginner.slice(firstSentence(note.beginner).length).trim() || note.relations, source: sourceOf(base) }
    : { type: "truefalse", topic: `organ:${base}`, q: FACTS[base].myth, answer: false, explain: FACTS[base].fix, source: sourceOf(base) };
}

/** Names that count as a full answer. For a pair of bones, naming one of them is not enough. */
function names(base: string): string[] {
  const all = [baseName(base), base.replace(/_/g, " "), ...(FACTS[base]?.also ?? [])];
  return baseName(base).includes("&") ? all.filter((n) => / and | & |bones/.test(n)) : all;
}

function short(base: string): QuizQuestion {
  const name = baseName(base);
  return { type: "short", topic: `organ:${base}`, q: `Name the structure: “${FACTS[base].clue}.”`, accepted: names(base), reference: name, explain: notesFor(membersOfBase(base)[0])?.beginner ?? "", source: sourceOf(base) };
}

function match(topic: TopicKey, bases: string[], rng: Rng): QuizQuestion {
  const pairs = bases.map((b) => ({ left: baseName(b), right: FACTS[b].clue }));
  return { type: "match", topic, q: "Match each structure with its description.", pairs, shuffled: shuffle(pairs.map((p) => p.right), rng), explain: "Each description fits only one of these structures." };
}

function lessons(system: SystemId, level: TutorLevel, only?: string): QuizQuestion[] {
  return SIMS.filter((s) => (only ? s.id === only : simSystem(s.id) === system)).flatMap((s) => {
    const items = level === "beginner" ? s.beginner.quiz : level === "advanced" ? s.advanced.quiz : [...s.beginner.quiz, ...s.advanced.quiz];
    return items.map((x): QuizQuestion => ({ type: "choice", topic: `simulation:${s.id}`, q: x.q, options: x.options, answer: x.answer, explain: x.explain, source: { label: `${s.sources[0].publisher}, ${s.sources[0].title}`, url: s.sources[0].url } }));
  });
}

function forDisease(d: DiseaseProfile, rng: Rng, loaded: readonly string[] | null): QuizQuestion[] {
  const topic: TopicKey = `disease:${d.id}`;
  const name = inSentence(d.name);
  const source = diseaseSource(d);
  const bases = [...new Set(d.affected.map((a) => baseOf(a.id)))];
  // Statements from conditions that share no system and no structure, so they are false here.
  const strangers = shuffle(DISEASE_PROFILES.filter((o) => o.system !== d.system && !o.affected.some((a) => bases.includes(baseOf(a.id)))), rng);
  const primary = [...new Set(d.affected.filter((a) => a.role === "primary").map((a) => baseOf(a.id)))];
  const out: QuizQuestion[] = [];

  const changes = shuffle([d.changes[0], ...strangers.slice(0, 2).map((o) => o.changes[0])], rng);
  out.push({ type: "choice", topic, q: `What changes in the body with ${name}?`, options: changes, answer: changes.indexOf(d.changes[0]), explain: d.changes.slice(1).join(" "), source });

  const systems = shuffle([d.system, ...shuffle((["cardiovascular", "respiratory", "nervous", "digestive", "urinary", "endocrine"] as SystemId[]).filter((s) => s !== d.system), rng).slice(0, 3)], rng);
  out.push({ type: "choice", topic, q: `Which body system is mainly involved in ${name}?`, options: systems.map((s) => SYSTEM_BY_ID[s].name), answer: systems.indexOf(d.system), explain: PATHOLOGY[d.id].overview, source });

  if (strangers[0]) out.push({ type: "truefalse", topic, q: `In ${name}: “${strangers[0].changes[0]}”`, answer: false, explain: `That describes ${inSentence(strangers[0].name)}. In ${name}: ${d.changes[0]}`, source });
  out.push({ type: "truefalse", topic, q: `In ${name}: “${d.changes[1] ?? d.changes[0]}”`, answer: true, explain: PATHOLOGY[d.id].overview, source });

  if (primary.length === 1) {
    const note = d.affected.find((a) => baseOf(a.id) === primary[0])!.note;
    const clickable = loaded ? membersOfBase(primary[0]).filter((id) => loaded.includes(id) && FINDABLE.includes(id)) : [];
    if (clickable.length)
      out.push({ type: "find", topic, q: `Find the structure mainly affected by ${name}.`, target: clickable, hide: [...new Set(clickable.flatMap(covering))].filter((id) => loaded!.includes(id) && !clickable.includes(id)), frame: frameFor(clickable[0]).filter((id) => loaded!.includes(id)), explain: note, source });
    else
      out.push({ type: "short", topic, q: `Which structure in the HUMANX model is mainly affected by ${name}?`, accepted: names(primary[0]), reference: baseName(primary[0]), explain: note, source });
  }
  const healthy = shuffle([d.healthy, ...d.changes.slice(0, 2)], rng);
  out.push({ type: "choice", topic, q: `Which statement describes healthy anatomy, without ${name}?`, options: healthy, answer: healthy.indexOf(d.healthy), explain: "The other statements describe what changes in this condition.", source });
  return out;
}

export interface QuizOptions {
  level: TutorLevel;
  count?: number;
  /** Structures in the 3D model in front of the student. Null where there is none to click. */
  loaded?: readonly string[] | null;
  rng?: Rng;
  types?: readonly QuizType[];
}

/** Builds a quiz, or null when HUMANX has no content to ask about (for example the reproductive system). */
export function buildQuiz(key: TopicKey, { level, count = 6, loaded = null, rng = Math.random, types }: QuizOptions): Quiz | null {
  const topic = getTopic(key);
  if (!topic) return null;
  const pool = candidates(topic, level, loaded, rng).filter((q) => !types || types.includes(q.type));
  if (!pool.length) return null;
  // Take one of each type in turn, so a short quiz still has variety. Never ask the same thing twice.
  const groups = new Map<QuizType, QuizQuestion[]>();
  for (const q of pool) groups.set(q.type, [...(groups.get(q.type) ?? []), q]);
  const picked: QuizQuestion[] = [];
  const used = new Set<string>();
  while (picked.length < count && [...groups.values()].some((g) => g.length)) {
    for (const g of groups.values()) {
      const at = g.findIndex((q) => !used.has(idea(q)));
      if (at < 0) {
        g.length = 0;
        continue;
      }
      const [q] = g.splice(at, 1);
      used.add(idea(q));
      picked.push(q);
      if (picked.length === count) break;
    }
  }
  return { topic: key, title: topic.title, origin: "built-in", questions: shuffle(picked, rng) };
}

/** What a question tests. Asking for a structure from one clue in two formats would give the second away. */
function idea(q: QuizQuestion): string {
  const clue = /“([^”]+)”/.exec(q.q)?.[1];
  if (q.type === "match" || !clue) return `${q.type}|${q.q}`;
  return clue;
}

function candidates(topic: Topic, level: TutorLevel, loaded: readonly string[] | null, rng: Rng): QuizQuestion[] {
  if (topic.kind === "disease") return shuffle(forDisease(getProfile(topic.id)!, rng, loaded), rng);
  if (topic.kind === "simulation") {
    const s = SIM_BY_ID[topic.id as keyof typeof SIM_BY_ID];
    // One simulation has only a few questions of its own: the structures involved fill the rest.
    const shown = [...new Set(s.highlight.map(baseOf))].filter((b) => FACTS[b]);
    const bases = shown.length ? shown : ORGAN_BASES.filter((b) => FACTS[b] && systemOf(b) === topic.system);
    return [...shuffle(lessons(topic.system, level, topic.id), rng), ...bases.flatMap((b) => [truth(b, false), short(b)])];
  }
  const bases = topic.kind === "organ" ? [topic.id] : shuffle(ORGAN_BASES.filter((b) => FACTS[b] && systemOf(b) === topic.id), rng);
  if (!bases.length) return [];
  const about = bases.flatMap((b) => [choice(b, rng), position(b, rng), loaded && find(b, loaded), truth(b, false), truth(b, true), short(b)]).filter((q): q is QuizQuestion => !!q);
  const four = [...bases, ...others(bases[0], 4, rng, (b) => bases.includes(b))].slice(0, 4);
  const own = lessons(topic.system, level).filter((q) => topic.kind === "system" || relevant(q, topic.id));
  return [...shuffle(about, rng), match(topic.key, four, rng), ...shuffle(own, rng)];
}

/** Lesson questions that name the structure, for a quiz about one organ. */
const relevant = (q: QuizQuestion, base: string) => new RegExp(`\\b${baseLower(base).replace(/s$/, "")}`, "i").test(`${q.q} ${"options" in q ? q.options.join(" ") : ""} ${q.explain}`);

const clean = (s: string) =>
  s
    .toLowerCase()
    .replace(/\b(the|a|an|left|right)\b/g, " ")
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
const stem = (s: string) => s.replace(/(es|s)$/, "");

/** Real structures one letter apart: never a typing slip for each other. */
const LOOKALIKES = [["ileum", "ilium"], ["afferent", "efferent"], ["abduction", "adduction"], ["abductor", "adductor"]];
const lookalike = (a: string, b: string) => LOOKALIKES.some(([x, y]) => (a.includes(x) && b.includes(y)) || (a.includes(y) && b.includes(x)));

/** Two letters typed the wrong way round, as in "chily" for "chyli". */
function swapped(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  const [i, j, more] = [...a].map((_, k) => k).filter((k) => a[k] !== b[k]);
  return j !== undefined && more === undefined && a[i] === b[j] && a[j] === b[i];
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** Accepts any listed name, ignoring case, "the", side and plural, and one typing slip in longer words. */
export function gradeShort(typed: string, accepted: readonly string[]): boolean {
  const t = clean(typed);
  if (!t) return false;
  return accepted.some((x) => {
    const want = clean(x);
    if (t === want || stem(t) === stem(want)) return true;
    // A near miss must not be a different structure ("tibia" is one letter from nothing else, "patella" likewise).
    const other = ORGAN_BASES.some((b) => clean(baseName(b)) === t && !accepted.some((y) => clean(y) === t));
    return !other && !lookalike(t, want) && want.length >= 5 && (distance(t, want) <= 1 || swapped(t, want));
  });
}

