/**
 * HUMANX courses: one structured document per course (course → modules → lessons → blocks).
 *
 * Every block points at content HUMANX already has (a structure, a Living Human simulation, a dissection
 * guide or layer, a condition, Arena questions, the AI tutor); nothing is copied. `readCourse` is the only
 * way in: it drops anything that does not exist, clamps text, and fills in the answer key of Arena
 * questions from the bank. It runs on save, on publish and on every read.
 *
 * Progress, analytics and assignment status are computed from stored records by the pure functions below.
 */
import { isPaperId } from "@/lib/research/ids";
import { ORGANS } from "@/data/organs";
import { PATHOLOGY } from "@/data/pathology";
import { PROFILE_BY_ID } from "@/data/diseaseProfiles";
import { SYSTEMS } from "@/data/systems";
import { getTopic, type TopicKey } from "@/data/topics";
import { checkOptions, checkQuestion, LAYERS } from "@/features/classroom/model";
import { SEQUENCE_BY_ID } from "@/features/dissection/content/sequences";
import { LAYERS as DISSECTION_LAYERS, type LayerId } from "@/features/dissection/layers";
import { SIM_BY_ID } from "@/features/living-human/content";
import type { SimId } from "@/features/living-human/simStore";
import { PATHS } from "@/features/progress/paths";
import { isVariant, variantsWith } from "@/lib/modelConfig";
import type { AnatomyVariant, LayerMode, SystemId } from "@/types/anatomy";

// ---------------------------------------------------------------- types

export interface Reference {
  label: string;
  url: string;
}
export type CustomQuestion = { id: string; source: "custom"; q: string; options: string[]; answer: string; explain: string };
export type ArenaRef = { id: string; source: "arena"; arena: string; answer: string };
export type Question = CustomQuestion | ArenaRef;
/** A paper on a reading list. Bibliographic fields are refreshed from the source when the course is published. */
export interface ResearchRef {
  id: string;
  title: string;
  authors: string;
  journal: string | null;
  year: string | null;
  url: string;
  /** Why the educator recommends it. */
  note: string;
}

export type Block =
  | { id: string; type: "explorer"; structure: string; highlight: string[]; variant?: AnatomyVariant; layer: LayerMode; text: string; refs: Reference[] }
  | { id: string; type: "living"; sim: SimId; level: "beginner" | "advanced"; objective: string; interaction: string }
  | { id: string; type: "dissection"; guide: string | null; layer: LayerId | null; text: string }
  | { id: string; type: "pathology"; disease: string; objective: string; compare: boolean; text: string }
  | { id: string; type: "check"; title: string; questions: Question[]; passPct: number; attempts: number; objective: number | null }
  | { id: string; type: "tutor"; instructions: string; prompts: string[]; topic: TopicKey | null }
  | { id: string; type: "research"; title: string; task: string; papers: ResearchRef[] };
export type BlockType = Block["type"];

export interface Lesson {
  id: string;
  title: string;
  summary: string;
  minutes: number;
  objectives: string[];
  prerequisites: string[];
  /** "visit": finish every block. "pass": also pass every knowledge check. */
  completion: "visit" | "pass";
  blocks: Block[];
}
export interface Module {
  id: string;
  title: string;
  lessons: Lesson[];
}
export interface Course {
  title: string;
  summary: string;
  objectives: string[];
  systems: SystemId[];
  /** A Phase 8 learning path that this course builds on, shown to students. */
  path: string | null;
  modules: Module[];
}

export const LIMITS = { modules: 20, lessons: 30, blocks: 20, questions: 10, objectives: 8, refs: 5, prompts: 4, papers: 8 } as const;
export const BLOCK_LABEL: Record<BlockType, string> = {
  explorer: "Anatomy Explorer",
  living: "Living Human",
  dissection: "Dissection Lab",
  pathology: "Pathology Lab",
  check: "Knowledge check",
  tutor: "AI Tutor",
  research: "Research reading",
};

export const EMPTY_COURSE: Course = { title: "", summary: "", objectives: [], systems: [], path: null, modules: [] };

// ---------------------------------------------------------------- reading

const ID = /^[a-z0-9-]{4,36}$/;
export const newId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 10);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
/** Plain text: control characters removed, whitespace collapsed, clamped. */
export function text(v: unknown, max: number): string {
  if (typeof v !== "string") return "";
  // eslint-disable-next-line no-control-regex
  return v.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").replace(/[ \t]+/g, " ").trim().slice(0, max);
}
const id = (v: unknown, seen: Set<string>): string | null => (typeof v === "string" && ID.test(v) && !seen.has(v) ? (seen.add(v), v) : null);
const texts = (v: unknown, max: number, count: number) => arr(v).map((x) => text(x, max)).filter(Boolean).slice(0, count);
const organ = (v: unknown) => (typeof v === "string" && Object.hasOwn(ORGANS, v) ? v : null);
const pick = <T extends string>(v: unknown, options: readonly T[], fallback: T): T => (options.includes(v as T) ? (v as T) : fallback);
const clampInt = (v: unknown, min: number, max: number, fallback: number) => (Number.isInteger(v) ? Math.min(max, Math.max(min, v as number)) : fallback);

function url(v: unknown): string | null {
  if (typeof v !== "string" || v.length > 300) return null;
  try {
    const u = new URL(v);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/**
 * "required": an editor's or the database's full document. "hidden": a student's copy, where the
 * database has removed custom questions' answers and explanations (they are graded and explained there).
 */
export type AnswerKeys = "required" | "hidden";

function readQuestion(raw: unknown, seen: Set<string>, keys: AnswerKeys = "required"): Question | null {
  const r = obj(raw);
  const qid = id(r.id, seen);
  if (!qid) return null;
  if (r.source === "arena") {
    const q = checkQuestion(r.arena);
    if (!q) return null;
    // The key always comes from the bank, never from what was sent.
    return { id: qid, source: "arena", arena: q.id, answer: q.type === "choice" ? q.options[0] : q.answer ? "True" : "False" };
  }
  const options = [...new Set(texts(r.options, 140, 6))];
  const answer = text(r.answer, 140);
  const q = text(r.q, 300);
  if (!q || options.length < 2) return null;
  if (keys === "hidden") return { id: qid, source: "custom", q, options, answer: "", explain: "" };
  if (!options.includes(answer)) return null;
  return { id: qid, source: "custom", q, options, answer, explain: text(r.explain, 600) };
}

// Reading-list links only ever point at the research sources HUMANX uses.
const RESEARCH_HOSTS = ["pubmed.ncbi.nlm.nih.gov", "europepmc.org", "www.ncbi.nlm.nih.gov"];
function readResearchRef(raw: unknown): ResearchRef | null {
  const r = obj(raw);
  const link = url(r.url);
  if (!isPaperId(r.id) || !link || !RESEARCH_HOSTS.includes(new URL(link).host)) return null;
  const title = text(r.title, 400);
  if (!title) return null;
  const year = typeof r.year === "string" && /^\d{4}$/.test(r.year) ? r.year : null;
  return { id: r.id, title, authors: text(r.authors, 160), journal: text(r.journal, 200) || null, year, url: link, note: text(r.note, 300) };
}

function readBlock(raw: unknown, seen: Set<string>, objectives: number, keys: AnswerKeys): Block | null {
  const r = obj(raw);
  const bid = id(r.id, seen);
  if (!bid) return null;
  switch (r.type) {
    case "explorer": {
      const structure = organ(r.structure);
      if (!structure) return null;
      const refs = arr(r.refs)
        .map((x) => ({ label: text(obj(x).label, 80), url: url(obj(x).url) }))
        .filter((x): x is Reference => !!x.label && !!x.url)
        .slice(0, LIMITS.refs);
      const highlight = [...new Set(arr(r.highlight).map(organ).filter((x): x is string => !!x))].slice(0, 12);
      const variant = isVariant(r.variant) && variantsWith([structure]).includes(r.variant) ? { variant: r.variant } : {};
      return { id: bid, type: "explorer", structure, highlight, ...variant, layer: pick(r.layer, LAYERS, "translucent"), text: text(r.text, 1200), refs };
    }
    case "living":
      if (typeof r.sim !== "string" || !Object.hasOwn(SIM_BY_ID, r.sim)) return null;
      return { id: bid, type: "living", sim: r.sim as SimId, level: pick(r.level, ["beginner", "advanced"] as const, "beginner"), objective: text(r.objective, 300), interaction: text(r.interaction, 600) };
    case "dissection": {
      const guide = typeof r.guide === "string" && Object.hasOwn(SEQUENCE_BY_ID, r.guide) ? r.guide : null;
      const layer = DISSECTION_LAYERS.some((l) => l.id === r.layer) ? (r.layer as LayerId) : null;
      if (!guide && !layer) return null;
      return { id: bid, type: "dissection", guide, layer: guide ? null : layer, text: text(r.text, 1200) };
    }
    case "pathology": {
      if (typeof r.disease !== "string" || !Object.hasOwn(PROFILE_BY_ID, r.disease)) return null;
      return { id: bid, type: "pathology", disease: r.disease, objective: text(r.objective, 300), compare: r.compare === true && canCompare(r.disease), text: text(r.text, 1200) };
    }
    case "check": {
      const qs = new Set<string>();
      const questions = arr(r.questions).map((q) => readQuestion(q, qs, keys)).filter((q): q is Question => !!q).slice(0, LIMITS.questions);
      const objective = Number.isInteger(r.objective) && (r.objective as number) >= 0 && (r.objective as number) < objectives ? (r.objective as number) : null;
      return { id: bid, type: "check", title: text(r.title, 100), questions, passPct: clampInt(r.passPct, 0, 100, 70), attempts: clampInt(r.attempts, 0, 5, 0), objective };
    }
    case "tutor":
      return { id: bid, type: "tutor", instructions: text(r.instructions, 800), prompts: texts(r.prompts, 200, LIMITS.prompts), topic: getTopic(r.topic)?.key ?? null };
    case "research": {
      const seenPapers = new Set<string>();
      const papers = arr(r.papers).flatMap((x) => {
        const p = readResearchRef(x);
        if (!p || seenPapers.has(p.id)) return [];
        seenPapers.add(p.id);
        return [p];
      });
      return { id: bid, type: "research", title: text(r.title, 100), task: text(r.task, 800), papers: papers.slice(0, LIMITS.papers) };
    }
    default:
      return null;
  }
}

/** A valid course from anything: unknown or missing content is dropped, never guessed. */
export function readCourse(raw: unknown, keys: AnswerKeys = "required"): Course {
  const r = obj(raw);
  const objectives = texts(r.objectives, 200, LIMITS.objectives);
  const seen = new Set<string>();
  const modules: Module[] = arr(r.modules)
    .map((m): Module | null => {
      const mo = obj(m);
      const mid = id(mo.id, seen);
      if (!mid) return null;
      const lessons = arr(mo.lessons)
        .map((l): Lesson | null => {
          const lo = obj(l);
          const lid = id(lo.id, seen);
          if (!lid) return null;
          return {
            id: lid,
            title: text(lo.title, 100),
            summary: text(lo.summary, 600),
            minutes: clampInt(lo.minutes, 1, 240, 15),
            objectives: texts(lo.objectives, 200, LIMITS.objectives),
            prerequisites: texts(lo.prerequisites, 36, 10),
            completion: pick(lo.completion, ["visit", "pass"] as const, "visit"),
            blocks: arr(lo.blocks).map((b) => readBlock(b, seen, objectives.length, keys)).filter((b): b is Block => !!b).slice(0, LIMITS.blocks),
          };
        })
        .filter((l): l is Lesson => !!l)
        .slice(0, LIMITS.lessons);
      return { id: mid, title: text(mo.title, 100), lessons };
    })
    .filter((m): m is Module => !!m)
    .slice(0, LIMITS.modules);
  // Prerequisites can only name earlier lessons, so there are no cycles.
  const before = new Set<string>();
  for (const m of modules)
    for (const l of m.lessons) {
      l.prerequisites = [...new Set(l.prerequisites)].filter((p) => before.has(p));
      before.add(l.id);
    }
  const systemIds = SYSTEMS.map((s) => s.id);
  return {
    title: text(r.title, 100),
    summary: text(r.summary, 1200),
    objectives,
    systems: [...new Set(arr(r.systems).filter((s): s is SystemId => systemIds.includes(s as SystemId)))],
    path: typeof r.path === "string" && PATHS.some((p) => p.id === r.path) ? r.path : null,
    modules,
  };
}

export const canCompare = (disease: string) => !!PATHOLOGY[disease]?.simulation;
export const lessonsOf = (c: Course) => c.modules.flatMap((m) => m.lessons);
export const findLesson = (c: Course, lessonId: string) => lessonsOf(c).find((l) => l.id === lessonId) ?? null;
export const courseMinutes = (c: Course) => lessonsOf(c).reduce((n, l) => n + l.minutes, 0);
export const questionText = (q: Question) => (q.source === "arena" ? (checkQuestion(q.arena)?.q ?? "") : q.q);
export const questionOptions = (q: Question) => (q.source === "arena" ? checkOptions(q.arena) : q.options);
export const questionExplain = (q: Question) => (q.source === "arena" ? (checkQuestion(q.arena)?.explain ?? "") : q.explain);

/** What still stops a course from being published, in plain words. An empty list means it can go out. */
export function publishProblems(c: Course): string[] {
  const out: string[] = [];
  if (c.title.length < 3) out.push("Give the course a title.");
  if (!c.summary) out.push("Add a short description.");
  const lessons = lessonsOf(c);
  if (!lessons.length) out.push("Add at least one lesson.");
  for (const m of c.modules) if (!m.title) out.push("Every module needs a title.");
  for (const l of lessons) {
    if (!l.title) out.push("Every lesson needs a title.");
    if (!l.blocks.length) out.push(`“${l.title || "Untitled lesson"}” has no blocks.`);
    for (const b of l.blocks) if (b.type === "check" && !b.questions.length) out.push(`A knowledge check in “${l.title || "Untitled lesson"}” has no questions.`);
    for (const b of l.blocks) if (b.type === "research" && !b.papers.length) out.push(`A research reading in “${l.title || "Untitled lesson"}” has no papers.`);
  }
  return [...new Set(out)];
}

// ---------------------------------------------------------------- progress

export interface ProgressRow {
  lesson_id: string;
  block_id: string;
  kind: "block_done" | "answer";
  question_id: string | null;
  correct: boolean | null;
}
export interface CheckState {
  answered: number;
  right: number;
  total: number;
  /** Latest answer per question. */
  latest: Record<string, boolean>;
  attemptsUsed: Record<string, number>;
  passed: boolean;
}
export interface LessonState {
  id: string;
  done: Set<string>;
  checks: Record<string, CheckState>;
  complete: boolean;
  locked: boolean;
  /** 0–1: blocks finished (and checks passed when required). */
  fraction: number;
}
export interface CourseState {
  lessons: Record<string, LessonState>;
  completed: number;
  total: number;
  complete: boolean;
  started: boolean;
}

export function checkState(block: Extract<Block, { type: "check" }>, rows: ProgressRow[]): CheckState {
  const latest: Record<string, boolean> = {};
  const attemptsUsed: Record<string, number> = {};
  for (const r of rows)
    if (r.kind === "answer" && r.block_id === block.id && r.question_id && block.questions.some((q) => q.id === r.question_id)) {
      latest[r.question_id] = !!r.correct;
      attemptsUsed[r.question_id] = (attemptsUsed[r.question_id] ?? 0) + 1;
    }
  const total = block.questions.length;
  const answered = Object.keys(latest).length;
  const right = Object.values(latest).filter(Boolean).length;
  return { answered, right, total, latest, attemptsUsed, passed: total > 0 && answered === total && (right / total) * 100 >= block.passPct };
}

/** Rows must be in the order they happened. */
export function courseState(c: Course, rows: ProgressRow[]): CourseState {
  const lessons: Record<string, LessonState> = {};
  let completed = 0;
  const all = lessonsOf(c);
  for (const l of all) {
    const mine = rows.filter((r) => r.lesson_id === l.id);
    const done = new Set(mine.filter((r) => r.kind === "block_done").map((r) => r.block_id));
    const checks: Record<string, CheckState> = {};
    let parts = 0;
    for (const b of l.blocks) {
      if (b.type === "check") {
        const s = checkState(b, mine);
        checks[b.id] = s;
        // An answered check counts as finished; under "pass" it must also be passed.
        const finished = s.answered === s.total && s.total > 0;
        if (finished) done.add(b.id);
        if (l.completion === "pass" ? s.passed : finished) parts++;
      } else if (done.has(b.id)) parts++;
    }
    const complete = l.blocks.length > 0 && parts === l.blocks.length;
    if (complete) completed++;
    lessons[l.id] = { id: l.id, done, checks, complete, locked: false, fraction: l.blocks.length ? parts / l.blocks.length : 0 };
  }
  for (const l of all) lessons[l.id].locked = l.prerequisites.some((p) => !lessons[p]?.complete);
  return { lessons, completed, total: all.length, complete: all.length > 0 && completed === all.length, started: rows.length > 0 };
}

// ---------------------------------------------------------------- assignments

export interface Assignment {
  id: string;
  course_id: string;
  lesson_id: string | null;
  title: string;
  description: string;
  due_at: string | null;
  requirement: "complete" | "pass";
  created_at: string;
}
export type AssignmentStatus = "done" | "in-progress" | "not-started" | "overdue" | "unavailable";
export const ASSIGNMENT_LABEL: Record<AssignmentStatus, string> = {
  done: "Done",
  "in-progress": "In progress",
  "not-started": "Not started",
  overdue: "Overdue",
  unavailable: "No longer in the course",
};

/** Status from stored progress only. "pass" needs every check in scope passed, whatever the lesson's own rule. */
export function assignmentStatus(a: Pick<Assignment, "lesson_id" | "due_at" | "requirement">, c: Course, state: CourseState, now: number): AssignmentStatus {
  const scope = a.lesson_id ? [findLesson(c, a.lesson_id)] : lessonsOf(c);
  if (!scope.length || scope.some((l) => !l)) return "unavailable";
  const lessons = scope as Lesson[];
  const met = lessons.every((l) => {
    const s = state.lessons[l.id];
    if (a.requirement === "complete") return s.complete;
    return l.blocks.length > 0 && l.blocks.every((b) => (b.type === "check" ? s.checks[b.id]?.passed : s.done.has(b.id)));
  });
  if (met) return "done";
  if (a.due_at && Date.parse(a.due_at) < now) return "overdue";
  return lessons.some((l) => state.lessons[l.id].done.size > 0) ? "in-progress" : "not-started";
}

// ---------------------------------------------------------------- analytics

/** Fewer people than this and a rate is "not enough data yet", never a percentage. */
export const MIN_STUDENTS = 3;

export interface AnalyticsRow {
  student: number;
  kind: "enrolled" | "block_done" | "answer";
  lesson_id: string | null;
  block_id: string | null;
  question_id: string | null;
  correct: boolean | null;
  attempt: number | null;
}
/** A measured rate, or why there is none. `n` is how many students it is based on. */
export type Rate = { kind: "none" } | { kind: "insufficient"; n: number } | { kind: "rate"; n: number; value: number };
export const rate = (hits: number, n: number): Rate => (n === 0 ? { kind: "none" } : n < MIN_STUDENTS ? { kind: "insufficient", n } : { kind: "rate", n, value: hits / n });

export interface CourseAnalytics {
  enrolled: number;
  started: number;
  courseCompletion: Rate;
  lessons: { id: string; title: string; completion: Rate; reached: number }[];
  questions: { lessonId: string; blockId: string; id: string; text: string; firstTry: Rate }[];
  /** Questions answered wrongly on the first try most often, with enough answers to say so. */
  missed: { text: string; firstTry: Rate }[];
  objectives: { text: string; firstTry: Rate; questions: number }[];
}

export function analyticsOf(c: Course, rows: AnalyticsRow[]): CourseAnalytics {
  const students = [...new Set(rows.filter((r) => r.kind === "enrolled").map((r) => r.student))];
  const byStudent = new Map<number, ProgressRow[]>();
  for (const r of rows)
    if (r.kind !== "enrolled" && r.lesson_id && r.block_id) {
      const list = byStudent.get(r.student) ?? [];
      list.push({ lesson_id: r.lesson_id, block_id: r.block_id, kind: r.kind, question_id: r.question_id, correct: r.correct });
      byStudent.set(r.student, list);
    }
  const states = students.map((s) => courseState(c, byStudent.get(s) ?? []));
  const enrolled = students.length;
  const all = lessonsOf(c);
  const lessons = all.map((l) => {
    const reached = states.filter((s) => s.lessons[l.id].done.size > 0).length;
    return { id: l.id, title: l.title, reached, completion: rate(states.filter((s) => s.lessons[l.id].complete).length, enrolled) };
  });
  // First attempts only: later attempts measure the feedback, not what students knew.
  const first = rows.filter((r) => r.kind === "answer" && r.attempt === 1 && r.question_id);
  const questions: CourseAnalytics["questions"] = [];
  const objectiveHits = c.objectives.map(() => ({ right: 0, n: 0, questions: 0 }));
  for (const l of all)
    for (const b of l.blocks) {
      if (b.type !== "check") continue;
      for (const q of b.questions) {
        const answers = first.filter((r) => r.block_id === b.id && r.question_id === q.id);
        const right = answers.filter((r) => r.correct).length;
        questions.push({ lessonId: l.id, blockId: b.id, id: q.id, text: questionText(q), firstTry: rate(right, answers.length) });
        if (b.objective !== null && objectiveHits[b.objective]) {
          objectiveHits[b.objective].right += right;
          objectiveHits[b.objective].n += answers.length;
          objectiveHits[b.objective].questions++;
        }
      }
    }
  const missed = questions
    .filter((q): q is typeof q & { firstTry: Extract<Rate, { kind: "rate" }> } => q.firstTry.kind === "rate" && q.firstTry.value < 1)
    .sort((a, b) => a.firstTry.value - b.firstTry.value)
    .slice(0, 5)
    .map((q) => ({ text: q.text, firstTry: q.firstTry }));
  return {
    enrolled,
    started: states.filter((s) => s.started).length,
    courseCompletion: rate(states.filter((s) => s.complete).length, enrolled),
    lessons,
    questions,
    missed,
    objectives: c.objectives.map((t, i) => ({ text: t, questions: objectiveHits[i].questions, firstTry: rate(objectiveHits[i].right, objectiveHits[i].n) })),
  };
}

// ---------------------------------------------------------------- links into the worlds

export function blockHref(b: Block): string | null {
  switch (b.type) {
    case "explorer":
      return `${b.highlight.length ? `/explorer?highlight=${b.highlight.join(",")}` : `/explorer?focus=${b.structure}&layer=${b.layer}`}${b.variant ? `&body=${b.variant}` : ""}`;
    case "living":
      return `/living?sim=${b.sim}`;
    case "dissection":
      return b.guide ? `/dissection?guide=${b.guide}` : `/dissection?layer=${b.layer}`;
    case "pathology":
      return `/diseases?id=${b.disease}&panel=learn${b.compare ? "&compare=1" : ""}`;
    default:
      return null;
  }
}

export function blockTitle(b: Block): string {
  switch (b.type) {
    case "explorer":
      return ORGANS[b.structure]?.name ?? "Structure";
    case "living":
      return SIM_BY_ID[b.sim]?.title ?? "Simulation";
    case "dissection":
      return b.guide ? SEQUENCE_BY_ID[b.guide]?.title ?? "Guided dissection" : `${DISSECTION_LAYERS.find((l) => l.id === b.layer)?.name ?? "Layer"} layer`;
    case "pathology":
      return PROFILE_BY_ID[b.disease]?.name ?? "Condition";
    case "check":
      return b.title || `Knowledge check · ${b.questions.length} question${b.questions.length === 1 ? "" : "s"}`;
    case "tutor":
      return "Ask the AI tutor";
    case "research":
      return b.title || `Research reading · ${b.papers.length} paper${b.papers.length === 1 ? "" : "s"}`;
  }
}
