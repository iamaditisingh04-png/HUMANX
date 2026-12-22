import { getTopic, type TopicKey } from "@/data/topics";
import type { SourceLink } from "@/features/ai-tutor/types";
import type { QuizQuestion } from "./quiz";

/** One question as the AI returns it (see the schema in app/api/tutor/quiz/route.ts). */
export interface RawQuestion {
  type?: unknown;
  question?: unknown;
  options?: unknown;
  correct?: unknown;
  pairs?: unknown;
  accepted?: unknown;
  explanation?: unknown;
  source?: unknown;
}

const str = (v: unknown, max = 400) => (typeof v === "string" && v.trim() && v.length <= max ? v.trim() : null);
const strings = (v: unknown) => (Array.isArray(v) ? v.map((x) => str(x, 200)).filter((x): x is string => !!x) : []);
const distinct = (a: string[]) => new Set(a.map((x) => x.toLowerCase())).size === a.length;

/**
 * Keeps an AI-written question only when it can be marked fairly: one listed answer, no repeated
 * options, and a citation to a reference that was really supplied. Everything else is dropped.
 */
export function checkQuestion(raw: RawQuestion, topic: TopicKey, sources: readonly SourceLink[], rng: () => number = Math.random): QuizQuestion | null {
  const q = str(raw.question);
  const explain = str(raw.explanation, 600);
  const source = typeof raw.source === "number" ? sources[raw.source - 1] : undefined;
  if (!q || !explain || !source || !getTopic(topic)) return null;
  const base = { topic, q, explain, source };
  if (raw.type === "choice") {
    const options = strings(raw.options);
    const right = str(raw.correct, 200);
    const answer = right ? options.indexOf(right) : -1;
    return options.length >= 3 && options.length <= 5 && distinct(options) && answer >= 0 ? { ...base, type: "choice", options, answer } : null;
  }
  if (raw.type === "truefalse") return raw.correct === "true" || raw.correct === "false" ? { ...base, type: "truefalse", answer: raw.correct === "true" } : null;
  if (raw.type === "short") {
    const accepted = strings(raw.accepted);
    return accepted.length && accepted.every((a) => a.split(" ").length <= 5) ? { ...base, type: "short", accepted, reference: accepted[0] } : null;
  }
  if (raw.type === "match") {
    const pairs = (Array.isArray(raw.pairs) ? raw.pairs : []).flatMap((p: { left?: unknown; right?: unknown } | null) => {
      const left = str(p?.left, 80);
      const right = str(p?.right, 200);
      return left && right ? [{ left, right }] : [];
    });
    if (pairs.length < 3 || pairs.length > 5 || !distinct(pairs.map((p) => p.left)) || !distinct(pairs.map((p) => p.right))) return null;
    const shuffled = pairs.map((p) => ({ r: p.right, k: rng() })).sort((a, b) => a.k - b.k).map((x) => x.r);
    return { ...base, type: "match", pairs, shuffled };
  }
  return null;
}
