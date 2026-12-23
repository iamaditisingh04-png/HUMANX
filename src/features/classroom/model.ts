import { AVAILABLE_VARIANTS, DEFAULT_VARIANT, isVariant, variantFor } from "@/lib/modelConfig";
import type { AnatomyVariant, LayerMode } from "@/types/anatomy";
import { ORGANS } from "@/data/organs";
import { getTopic, type TopicKey } from "@/data/topics";
import { getQuestion } from "@/features/challenge-arena/bank/all";
import { grade, type Given } from "@/features/challenge-arena/engine";
import { TOURS, type TourId } from "@/features/tour-guide/tourSteps";

/**
 * The classroom's shared 3D view and its rules, used by the server routes (to validate changes
 * before they reach the database) and by every client (to validate what arrives before applying it).
 * Only discrete camera commands are shared: "bring everyone to this structure", never orbit drags.
 */

export type Role = "host" | "presenter" | "participant";
export const LAYERS: readonly LayerMode[] = ["skin", "translucent", "dissected", "skeletal"];

export interface Annotation {
  id: string;
  /** Always a structure in the model, so a note can never float in empty space. */
  structure: string;
  text: string;
  by: string;
  at: number;
}

export type Activity = { type: "explore" } | { type: "tour"; tourId: TourId; step: number } | { type: "check"; checkId: string };

export interface RoomState {
  /** The body everyone in the room sees. */
  variant: AnatomyVariant;
  selected: string | null;
  /** A camera command for everyone. `seq` changes each time it is sent, so it is applied once. */
  focus: { ids: string[]; seq: number } | null;
  highlight: string[];
  hidden: string[];
  isolated: string | null;
  layer: LayerMode;
  activity: Activity;
  /** Presentation mode: followers' views are driven by the presenter. */
  presenting: boolean;
  annotations: Annotation[];
}

export const EMPTY_STATE: RoomState = { variant: DEFAULT_VARIANT, selected: null, focus: null, highlight: [], hidden: [], isolated: null, layer: "translucent", activity: { type: "explore" }, presenting: false, annotations: [] };

const isStructure = (v: unknown): v is string => typeof v === "string" && Object.hasOwn(ORGANS, v);
const structures = (v: unknown, max = 40) => (Array.isArray(v) ? [...new Set(v.filter(isStructure))].slice(0, max) : []);
const CLEAN_TEXT = /[\u0000-\u001f<>]/g;

function readActivity(v: unknown): Activity | null {
  if (!v || typeof v !== "object") return null;
  const a = v as Record<string, unknown>;
  if (a.type === "explore") return { type: "explore" };
  if (a.type === "tour" && typeof a.tourId === "string" && Object.hasOwn(TOURS, a.tourId)) {
    const step = Number(a.step);
    const tourId = a.tourId as TourId;
    return Number.isInteger(step) && step >= 0 && step < TOURS[tourId].steps.length ? { type: "tour", tourId, step } : null;
  }
  if (a.type === "check" && typeof a.checkId === "string" && /^[0-9a-f-]{36}$/i.test(a.checkId)) return { type: "check", checkId: a.checkId };
  return null;
}

function readAnnotations(v: unknown): Annotation[] {
  if (!Array.isArray(v)) return [];
  return v.slice(0, 20).flatMap((x): Annotation[] => {
    const a = (x ?? {}) as Record<string, unknown>;
    const text = typeof a.text === "string" ? a.text.replace(CLEAN_TEXT, " ").trim().slice(0, 140) : "";
    if (!isStructure(a.structure) || !text || typeof a.id !== "string" || !/^[a-z0-9-]{4,40}$/i.test(a.id)) return [];
    return [{ id: a.id, structure: a.structure, text, by: typeof a.by === "string" ? a.by.slice(0, 32) : "", at: typeof a.at === "number" && Number.isFinite(a.at) ? a.at : 0 }];
  });
}

/** A full state from the database (or anywhere): unknown structures and fields are dropped. */
export function readState(raw: unknown): RoomState {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const focus = r.focus && typeof r.focus === "object" ? (r.focus as Record<string, unknown>) : null;
  const ids = focus ? structures(focus.ids, 12) : [];
  return {
    variant: isVariant(r.variant) && AVAILABLE_VARIANTS.includes(r.variant) ? r.variant : DEFAULT_VARIANT,
    selected: isStructure(r.selected) ? r.selected : null,
    focus: focus && ids.length && Number.isInteger(focus.seq) ? { ids, seq: focus.seq as number } : null,
    highlight: structures(r.highlight),
    hidden: structures(r.hidden, 120),
    isolated: isStructure(r.isolated) ? r.isolated : null,
    layer: LAYERS.includes(r.layer as LayerMode) ? (r.layer as LayerMode) : "translucent",
    activity: readActivity(r.activity) ?? { type: "explore" },
    presenting: r.presenting === true,
    annotations: readAnnotations(r.annotations),
  };
}

export type StatePatch = Partial<RoomState>;

/** Adds a change of body to a shared view when the structures it shows are not in the current one. */
export function withBody(patch: StatePatch, ids: readonly string[], current: AnatomyVariant, needs?: AnatomyVariant): StatePatch {
  const variant = needs ?? variantFor(ids, current);
  return variant === current ? patch : { ...patch, variant };
}

/** A change from a presenter, checked field by field. Anything unknown or invalid refuses the whole change. */
export function readPatch(raw: unknown): StatePatch | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "bad change" };
  const r = raw as Record<string, unknown>;
  const out: StatePatch = {};
  for (const [k, v] of Object.entries(r)) {
    switch (k) {
      case "selected":
        if (v !== null && !isStructure(v)) return { error: "unknown structure" };
        out.selected = v as string | null;
        break;
      case "isolated":
        if (v !== null && !isStructure(v)) return { error: "unknown structure" };
        out.isolated = v as string | null;
        break;
      case "focus": {
        const f = v as { ids?: unknown; seq?: unknown } | null;
        if (f === null) {
          out.focus = null;
          break;
        }
        const ids = structures(f?.ids, 12);
        if (!ids.length || !Number.isInteger(f?.seq)) return { error: "bad camera command" };
        out.focus = { ids, seq: f!.seq as number };
        break;
      }
      case "highlight":
      case "hidden": {
        if (!Array.isArray(v) || v.some((x) => !isStructure(x))) return { error: "unknown structure" };
        out[k] = structures(v, k === "hidden" ? 120 : 40);
        break;
      }
      case "layer":
        if (!LAYERS.includes(v as LayerMode)) return { error: "unknown layer" };
        out.layer = v as LayerMode;
        break;
      case "activity": {
        const a = readActivity(v);
        if (!a) return { error: "unknown activity" };
        out.activity = a;
        break;
      }
      case "variant":
        if (!isVariant(v) || !AVAILABLE_VARIANTS.includes(v)) return { error: "unknown body" };
        out.variant = v;
        break;
      case "presenting":
        if (typeof v !== "boolean") return { error: "bad mode" };
        out.presenting = v;
        break;
      case "annotations": {
        const list = readAnnotations(v);
        if (!Array.isArray(v) || list.length !== v.length) return { error: "bad annotation" };
        out.annotations = list;
        break;
      }
      default:
        return { error: `unknown field ${k}` };
    }
  }
  return Object.keys(out).length ? out : { error: "empty change" };
}

/**
 * Updates arrive over the network out of order or twice. A client keeps the newest version only.
 */
export function newer(current: { version: number } | null, incoming: { version: number }): boolean {
  return !current || incoming.version > current.version;
}

// ---------------------------------------------------------------- rooms

/** 8 characters without look-alikes (no I, O, 0, 1). */
export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function normalizeCode(raw: string): string | null {
  const code = raw.toUpperCase().replace(/[\s-]/g, "");
  return /^[A-HJ-NP-Z2-9]{8}$/.test(code) ? code : null;
}
export const formatCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;

export interface NewRoom {
  title: string;
  topic: TopicKey | null;
  objectives: string[];
  hours: number;
}
export function readNewRoom(raw: unknown): NewRoom | { error: string } {
  const r = (raw ?? {}) as Record<string, unknown>;
  const title = typeof r.title === "string" ? r.title.replace(CLEAN_TEXT, " ").trim() : "";
  if (title.length < 3 || title.length > 80) return { error: "Give the session a title of 3 to 80 characters." };
  const topic = r.topic == null || r.topic === "" ? null : getTopic(r.topic)?.key;
  if (topic === undefined) return { error: "Pick a topic from HUMANX." };
  const objectives = (Array.isArray(r.objectives) ? r.objectives : []).map((o) => (typeof o === "string" ? o.replace(CLEAN_TEXT, " ").trim() : "")).filter(Boolean);
  if (objectives.length > 5 || objectives.some((o) => o.length > 140)) return { error: "Up to 5 objectives, 140 characters each." };
  const hours = Number(r.hours ?? 2);
  if (!Number.isInteger(hours) || hours < 1 || hours > 8) return { error: "A session lasts 1 to 8 hours." };
  return { title, topic, objectives, hours };
}

// ---------------------------------------------------------------- live checks

/** Arena questions a check may use: answered by choosing, with no 3D answer needed. */
export function checkQuestion(id: unknown) {
  const q = getQuestion(id);
  return q && (q.type === "choice" || q.type === "truefalse") ? q : null;
}

/** The answers a check question accepts (labels). The right one is not marked. */
export function checkOptions(id: string): string[] {
  const q = checkQuestion(id);
  if (!q) return [];
  return q.type === "choice" ? [...q.options].sort((a, b) => a.localeCompare(b)) : ["True", "False"];
}

/** An answer as sent by a student: one of the question's own options, nothing else. */
export function readGiven(id: string, raw: unknown): string | null {
  return typeof raw === "string" && checkOptions(id).includes(raw) ? raw : null;
}

export interface CheckResult {
  answered: number;
  right: number;
  options: { label: string; n: number; correct: boolean }[];
}

/** Grades the anonymous totals of a closed check with the Arena's own rules. */
export function tallyCheck(questionId: string, totals: { given: unknown; n: number }[]): CheckResult | null {
  const q = checkQuestion(questionId);
  if (!q) return null;
  const counts = new Map<string, number>();
  for (const t of totals) {
    const given = readGiven(questionId, t.given);
    const n = Number.isInteger(t.n) && t.n > 0 ? t.n : 0;
    if (given && n) counts.set(given, (counts.get(given) ?? 0) + n);
  }
  const options = checkOptions(questionId).map((label) => ({ label, n: counts.get(label) ?? 0, correct: grade(q, label as Given) }));
  return { answered: options.reduce((a, o) => a + o.n, 0), right: options.filter((o) => o.correct).reduce((a, o) => a + o.n, 0), options };
}

// ---------------------------------------------------------------- recap

export interface RoomEventRow {
  at: string;
  actor: string | null;
  kind: string;
  data: Record<string, unknown>;
}
export interface Recap {
  startedAt: number | null;
  endedAt: number | null;
  participants: number;
  structures: { id: string; name: string; times: number }[];
  tours: string[];
  annotations: { structure: string; text: string }[];
  checks: { question: string; answer: string; explain: string; result: CheckResult | null; yours: { given: string; correct: boolean } | null }[];
  questions: { asked: number; answered: number; texts: string[] };
}

/** The session as it happened: built only from the recorded log, closed checks and the chat. */
export function buildRecap(input: {
  events: RoomEventRow[];
  checks: { id: string; question_id: string; closed: boolean; totals: { given: unknown; n: number }[] }[];
  mine: Record<string, unknown>;
  questions: { body: string; answered: boolean }[];
}): Recap {
  const times = input.events.map((e) => Date.parse(e.at)).filter(Number.isFinite);
  const joined = new Set(input.events.filter((e) => e.kind === "joined" || e.kind === "created").map((e) => e.actor).filter(Boolean));
  const seen = new Map<string, number>();
  const tours: string[] = [];
  const annotations: Recap["annotations"] = [];
  for (const e of input.events) {
    const ids = e.kind === "shown" ? [e.data.structure] : e.kind === "focused" && Array.isArray(e.data.structures) ? e.data.structures : [];
    for (const id of ids) if (typeof id === "string" && ORGANS[id]) seen.set(id, (seen.get(id) ?? 0) + 1);
    if (e.kind === "activity" && e.data.type === "tour" && typeof e.data.tourId === "string" && Object.hasOwn(TOURS, e.data.tourId)) {
      const title = TOURS[e.data.tourId as TourId].title;
      if (!tours.includes(title)) tours.push(title);
    }
    if (e.kind === "annotated") {
      const a = readAnnotations([e.data])[0];
      if (a) annotations.push({ structure: ORGANS[a.structure].name, text: a.text });
    }
  }
  const ended = input.events.find((e) => e.kind === "ended");
  return {
    startedAt: times.length ? Math.min(...times) : null,
    endedAt: ended ? Date.parse(ended.at) : null,
    participants: joined.size,
    structures: [...seen.entries()].map(([id, n]) => ({ id, name: ORGANS[id].name, times: n })),
    tours,
    annotations,
    checks: input.checks.flatMap((c) => {
      const q = checkQuestion(c.question_id);
      if (!q || !c.closed) return [];
      const given = readGiven(c.question_id, input.mine[c.id]);
      return [{ question: q.q, answer: q.type === "choice" ? q.options[0] : q.answer ? "True" : "False", explain: q.explain, result: tallyCheck(c.question_id, c.totals), yours: given ? { given, correct: grade(q, given) } : null }];
    }),
    questions: { asked: input.questions.length, answered: input.questions.filter((q) => q.answered).length, texts: input.questions.map((q) => q.body).slice(0, 30) },
  };
}

// ---------------------------------------------------------------- guided tours in a session

/** The shared view for one step of an existing HUMANX tour. Questions inside tours are skipped here. */
export function tourStepPatch(tourId: TourId, step: number, seq: number): StatePatch | null {
  const s = TOURS[tourId]?.steps[step];
  if (!s) return null;
  const focus = s.focus.filter((id) => Object.hasOwn(ORGANS, id));
  const selected = s.select === null ? null : (s.select ?? focus[0] ?? null);
  return {
    activity: { type: "tour", tourId, step },
    layer: s.layer,
    highlight: focus,
    hidden: (s.hide ?? []).filter((id) => Object.hasOwn(ORGANS, id)),
    isolated: null,
    selected: selected && Object.hasOwn(ORGANS, selected) ? selected : null,
    focus: focus.length ? { ids: focus.slice(0, 12), seq } : null,
  };
}
