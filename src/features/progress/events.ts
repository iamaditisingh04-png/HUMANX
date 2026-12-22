import type { SystemId } from "@/types/anatomy";
import { getTopic, organTopic, type TopicKey } from "@/data/topics";
import { PROFILE_BY_ID } from "@/data/diseaseProfiles";
import { getQuestion } from "@/features/challenge-arena/bank/all";
import { SEQUENCE_BY_ID } from "@/features/dissection/content/sequences";
import { SIM_BY_ID } from "@/features/living-human/content";
import { TOURS } from "@/features/tour-guide/tourSteps";
import { ORGANS } from "@/data/organs";
import { isPaperId } from "@/lib/research/ids";

/**
 * One thing a student did. Everything HUMANX shows about progress (XP, streaks, mastery, revision,
 * achievements, paths) is computed from a list of these, so nothing can be shown that did not happen.
 * Shared by the browser (recording) and the server (validation before storing).
 */
export type EventKind =
  | "explored"
  | "answered"
  | "quiz_completed"
  | "tour_completed"
  | "simulation_completed"
  | "guide_completed"
  | "investigation_completed"
  | "pathology_tour_completed"
  | "tutor_question"
  | "revision_completed"
  // Research Lab (world "research"). The reference is a HUMANX paper id (pmid-…, pmc-…, ppr-…, nbk-…),
  // never a title, DOI or note text. Only the knowledge check measures understanding.
  | "paper_opened"
  | "abstract_reviewed"
  | "research_notes_created"
  | "paper_comparison_completed"
  | "research_knowledge_check_completed";

export type World = "hub" | "explorer" | "journey" | "living" | "dissection" | "pathology" | "arena" | "intelligence" | "immersive" | "learning" | "library" | "course" | "research";

export interface LearningEvent {
  id: string;
  kind: EventKind;
  /** What it was about: a topic, a question, a tour, a simulation… (checked against HUMANX's own lists). */
  ref: string;
  topic: TopicKey | null;
  system: SystemId | null;
  /** Answers only. */
  correct: boolean | null;
  /** Fraction right (0–1), for quizzes and assessments only. */
  score: number | null;
  world: World;
  /** Milliseconds since 1970. */
  at: number;
}

/** What the browser sends; topic and system are worked out again from `ref` where possible. */
export type EventInput = Pick<LearningEvent, "id" | "kind" | "ref" | "world" | "at"> & Partial<Pick<LearningEvent, "topic" | "correct" | "score">>;

export const KINDS: readonly EventKind[] = ["explored", "answered", "quiz_completed", "tour_completed", "simulation_completed", "guide_completed", "investigation_completed", "pathology_tour_completed", "tutor_question", "revision_completed", "paper_opened", "abstract_reviewed", "research_notes_created", "paper_comparison_completed", "research_knowledge_check_completed"];
export const WORLDS: readonly World[] = ["hub", "explorer", "journey", "living", "dissection", "pathology", "arena", "intelligence", "immersive", "learning", "library", "course", "research"];

/** Assessments measure understanding; everything else is activity. Kept apart everywhere. */
export const isAssessment = (e: Pick<LearningEvent, "kind">) => e.kind === "answered" || e.kind === "quiz_completed" || e.kind === "revision_completed" || e.kind === "investigation_completed" || e.kind === "research_knowledge_check_completed";

export const RESEARCH_KINDS: readonly EventKind[] = ["paper_opened", "abstract_reviewed", "research_notes_created", "paper_comparison_completed", "research_knowledge_check_completed"];
export const isResearch = (e: Pick<LearningEvent, "kind">) => RESEARCH_KINDS.includes(e.kind);

/** A comparison's reference: 2–4 different paper ids, sorted, joined with "+" (at most 71 characters). */
export function comparisonRef(ids: readonly string[]): string | null {
  const list = [...new Set(ids)].sort();
  return list.length >= 2 && list.length <= 4 && list.every(isPaperId) ? list.join("+") : null;
}
/** The paper ids an event refers to (empty for non-research events). */
export const paperIdsOf = (e: Pick<LearningEvent, "kind" | "ref">): string[] => (!isResearch(e) ? [] : e.kind === "paper_comparison_completed" ? e.ref.split("+") : [e.ref]);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EARLIEST = Date.UTC(2026, 0, 1);

/** Where an answered question came from, and the topic it tests. Null when the reference is unknown. */
export function questionTopic(ref: string): TopicKey | null {
  const arena = getQuestion(ref);
  if (arena) return arena.topic;
  // HUMANX Intelligence quiz: quiz:<topic key>:<n> (the questions themselves are written per quiz).
  const quiz = /^quiz:(.+):\d{1,2}$/.exec(ref);
  if (quiz) return getTopic(quiz[1])?.key ?? null;
  const [source, a, b, c] = ref.split(":");
  // Living Human lesson quiz: living:<simulation>:<beginner|advanced>:<n>
  if (source === "living" && Object.hasOwn(SIM_BY_ID, a) && (b === "beginner" || b === "advanced")) return `simulation:${a}`;
  // Dissection Lab: dissection:<question type>:<structure id>, or dissection:guide:<guide id>
  if (source === "dissection" && a === "guide") {
    const id = Object.hasOwn(SEQUENCE_BY_ID, b) ? SEQUENCE_BY_ID[b].steps[Number(c)]?.highlight[0] : undefined;
    return id && ORGANS[id] ? organTopic(id) : null;
  }
  if (source === "dissection" && ORGANS[b]) return organTopic(b);
  // Pathology Lab challenge: pathology:<challenge kind>:<condition id>
  if (source === "pathology" && Object.hasOwn(PROFILE_BY_ID, b)) return `disease:${b}`;
  // Immersive Mode and revision use Arena questions directly; the Intelligence quiz has its own topic.
  return null;
}

function validRef(kind: EventKind, ref: string): boolean {
  switch (kind) {
    case "explored":
    case "quiz_completed":
    case "revision_completed":
      return !!getTopic(ref);
    case "tutor_question":
      return ref === "general" || !!getTopic(ref);
    case "answered":
      return !!getQuestion(ref) || questionTopic(ref) !== null || /^dissection:guide:[a-z-]+:\d{1,2}$/.test(ref) && Object.hasOwn(SEQUENCE_BY_ID, ref.split(":")[2]);
    case "tour_completed":
      return Object.hasOwn(TOURS, ref);
    case "simulation_completed":
      return Object.hasOwn(SIM_BY_ID, ref);
    case "guide_completed":
      return Object.hasOwn(SEQUENCE_BY_ID, ref);
    case "investigation_completed":
    case "pathology_tour_completed":
      return Object.hasOwn(PROFILE_BY_ID, ref);
    case "paper_opened":
    case "abstract_reviewed":
    case "research_notes_created":
    case "research_knowledge_check_completed":
      return isPaperId(ref);
    case "paper_comparison_completed":
      return comparisonRef(ref.split("+")) === ref;
  }
}

/** The topic an event is about, derived from its reference (never taken on trust). */
function topicOf(kind: EventKind, ref: string, given: unknown): TopicKey | null {
  switch (kind) {
    case "explored":
    case "quiz_completed":
    case "revision_completed":
    case "tutor_question":
      return getTopic(ref)?.key ?? null;
    case "answered":
      return questionTopic(ref) ?? getTopic(given)?.key ?? null;
    case "simulation_completed":
      return `simulation:${ref}`;
    case "investigation_completed":
    case "pathology_tour_completed":
      return `disease:${ref}`;
    case "tour_completed": {
      const sys = ref === "full" || ref === "inside" ? null : ref;
      return sys ? (getTopic(`system:${sys}`)?.key ?? null) : null;
    }
    case "guide_completed": {
      const sys = SEQUENCE_BY_ID[ref]?.steps.flatMap((s) => s.highlight).map((id) => ORGANS[id]?.system)[0];
      return sys ? (getTopic(`system:${sys}`)?.key ?? null) : null;
    }
    // A paper's HUMANX topic comes from its MeSH indexing in the browser; only real topic keys are kept.
    case "paper_opened":
    case "abstract_reviewed":
    case "research_notes_created":
    case "paper_comparison_completed":
    case "research_knowledge_check_completed":
      return getTopic(given)?.key ?? null;
  }
}

/**
 * Checks one event from the browser. Returns the clean event, or a reason it was refused.
 * `now` is the server's clock: events from the future are refused.
 */
export function validateEvent(raw: unknown, now: number): LearningEvent | { error: string } {
  if (!raw || typeof raw !== "object") return { error: "not an object" };
  const r = raw as Record<string, unknown>;
  const kind = r.kind as EventKind;
  const ref = r.ref;
  if (typeof r.id !== "string" || !UUID.test(r.id)) return { error: "bad id" };
  if (!KINDS.includes(kind)) return { error: "unknown kind" };
  if (typeof ref !== "string" || ref.length < 1 || ref.length > 80 || !validRef(kind, ref)) return { error: `unknown ${kind} reference` };
  if (!WORLDS.includes(r.world as World)) return { error: "unknown world" };
  if (RESEARCH_KINDS.includes(kind) && r.world !== "research") return { error: "research activity outside the Research Lab" };
  if (typeof r.at !== "number" || !Number.isFinite(r.at) || r.at < EARLIEST || r.at > now + 10 * 60_000) return { error: "bad time" };
  const correct = kind === "answered" ? r.correct : null;
  if (kind === "answered" && typeof correct !== "boolean") return { error: "answer without a result" };
  const scored = kind === "quiz_completed" || kind === "revision_completed" || kind === "simulation_completed" || kind === "investigation_completed" || kind === "research_knowledge_check_completed";
  const score = scored ? r.score : null;
  if (scored && (typeof score !== "number" || !(score >= 0 && score <= 1))) return { error: "bad score" };
  const topic = topicOf(kind, ref, r.topic);
  return {
    id: r.id.toLowerCase(),
    kind,
    ref,
    topic,
    system: topic ? (getTopic(topic)?.system ?? null) : null,
    correct: correct as boolean | null,
    score: score as number | null,
    world: r.world as World,
    at: Math.round(r.at),
  };
}

/** Rows as stored in Postgres ↔ events. */
export interface EventRow {
  id: string;
  kind: EventKind;
  ref: string;
  topic: string | null;
  system: string | null;
  correct: boolean | null;
  score: number | null;
  world: World;
  at: string;
}
export const toRow = (e: LearningEvent): EventRow => ({ ...e, at: new Date(e.at).toISOString() });
/**
 * Stored rows are checked again when read. A student could write their own rows directly through
 * Supabase's API (RLS allows only their own); anything that is not valid HUMANX content is ignored.
 */
export function fromRow(r: EventRow): LearningEvent | null {
  const at = Date.parse(r.at);
  const v = validateEvent({ id: r.id, kind: r.kind, ref: r.ref, topic: r.topic, correct: r.correct, score: r.score, world: r.world, at }, Number.isFinite(at) ? Math.max(Date.now(), at) : Date.now());
  return "error" in v ? null : v;
}
