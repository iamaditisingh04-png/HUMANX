import { getTopic, topicHref, type TopicKey } from "@/data/topics";
import type { TutorAnswer, TutorContext } from "@/features/ai-tutor/types";
import { masteryOf, recommendationsOf, revisionQueue, STATUS_LABEL } from "./engine";
import type { LearningEvent } from "./events";

/**
 * What the AI tutor may know about the student's learning: a few topics and counts, never the
 * raw history, names or email. It is added to a question only when it is relevant.
 */
export interface LearningBrief {
  weak: { topic: TopicKey; right: number; total: number }[];
  strong: TopicKey[];
  due: { topic: TopicKey; overdueDays: number }[];
}

/** "What should I study?", "How am I doing?", "What am I weak at?"… */
export const STUDY_INTENT = /\b(what should i (study|learn|revise|review|do)( next)?|study next|my (progress|weak|strengths?|results?|revision)|how am i doing|what am i (weak|bad|good) at|weak(est)? (topics?|areas?|points?)|struggl\w*|what (do|should) i (need to )?(revise|review)|revision|recommend\w*|where should i start)\b/i;

export function learningBrief(events: readonly LearningEvent[], now = Date.now()): LearningBrief {
  const mastery = masteryOf(events);
  return {
    weak: mastery
      .filter((m) => m.status === "needs-work")
      .sort((a, b) => b.lastAt - a.lastAt)
      .slice(0, 5)
      .map((m) => ({ topic: m.topic, right: m.recent.right, total: m.recent.total })),
    strong: mastery.filter((m) => m.status === "strong").slice(0, 5).map((m) => m.topic),
    due: revisionQueue(events, now)
      .filter((r) => r.due)
      .slice(0, 5)
      .map((r) => ({ topic: r.topic, overdueDays: r.overdueDays })),
  };
}

const int = (v: unknown, max: number) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max ? v : null);

/** A brief sent by a signed-out browser: only known topics and small whole numbers survive. */
export function readLearningBrief(raw: unknown): LearningBrief | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const list = (v: unknown) => (Array.isArray(v) ? v.slice(0, 5) : []);
  const weak = list(r.weak).flatMap((w) => {
    const t = getTopic((w as { topic?: unknown })?.topic);
    const right = int((w as { right?: unknown }).right, 10);
    const total = int((w as { total?: unknown }).total, 10);
    return t && right !== null && total !== null && right <= total && total > 0 ? [{ topic: t.key, right, total }] : [];
  });
  const strong = list(r.strong).flatMap((k) => getTopic(k)?.key ?? []);
  const due = list(r.due).flatMap((d) => {
    const t = getTopic((d as { topic?: unknown })?.topic);
    const overdueDays = int((d as { overdueDays?: unknown }).overdueDays, 3650);
    return t && overdueDays !== null ? [{ topic: t.key, overdueDays }] : [];
  });
  return { weak, strong, due };
}

/** The topic the student is looking at, as the tutor sees it. */
function viewTopic(ctx: Pick<TutorContext, "organId" | "diseaseId" | "simId" | "systemId">): TopicKey | null {
  if (ctx.diseaseId) return getTopic(`disease:${ctx.diseaseId}`)?.key ?? null;
  if (ctx.simId) return getTopic(`simulation:${ctx.simId}`)?.key ?? null;
  if (ctx.organId) return getTopic(`organ:${ctx.organId.replace(/_(left|right)$/, "")}`)?.key ?? null;
  if (ctx.systemId) return getTopic(`system:${ctx.systemId}`)?.key ?? null;
  return null;
}

const title = (k: TopicKey) => getTopic(k)?.title ?? k;

/**
 * The lines added to the tutor's prompt, or "" when the learning record is not relevant to this
 * question. Study questions get the summary; otherwise only a note when the topic in view is one
 * the student has been getting wrong.
 */
export function briefForQuestion(brief: LearningBrief | null, question: string, ctx: Pick<TutorContext, "organId" | "diseaseId" | "simId" | "systemId">): string {
  if (!brief) return "";
  if (STUDY_INTENT.test(question)) {
    const lines = [
      brief.weak.length ? `Needs work (latest answers): ${brief.weak.map((w) => `${title(w.topic)} ${w.right}/${w.total} right`).join("; ")}` : "Needs work: none identified (or not enough answers yet).",
      brief.due.length ? `Due for revision: ${brief.due.map((d) => `${title(d.topic)}${d.overdueDays ? ` (${d.overdueDays} days overdue)` : ""}`).join("; ")}` : "Due for revision: nothing today.",
      brief.strong.length ? `Strong: ${brief.strong.map(title).join("; ")}` : "Strong: none yet.",
    ];
    return lines.join("\n");
  }
  const topic = viewTopic(ctx);
  const weak = topic && brief.weak.find((w) => w.topic === topic);
  return weak ? `The student has answered questions on ${title(weak.topic)}: ${weak.right} of the latest ${weak.total} right. Address common confusions gently.` : "";
}

/** Without an AI key: the same advice, from HUMANX's own rules, labelled as such. */
export function progressAnswer(events: readonly LearningEvent[], now = Date.now()): TutorAnswer {
  const recs = recommendationsOf(events, now, 4);
  const mastery = masteryOf(events);
  const weak = mastery.filter((m) => m.status === "needs-work");
  const strong = mastery.filter((m) => m.status === "strong");
  return {
    title: events.length ? "What to study next" : "Nothing recorded yet",
    sections: [
      { heading: "Suggested next", points: recs.map((r) => `${r.title}. Why: ${r.reason}`) },
      ...(weak.length ? [{ heading: "Needs work", points: weak.slice(0, 4).map((m) => `${m.title}: ${STATUS_LABEL[m.status].toLowerCase()}. ${m.reason}`) }] : []),
      ...(strong.length ? [{ heading: "Going well", points: strong.slice(0, 4).map((m) => `${m.title}: ${m.reason}`) }] : []),
    ],
    established: [],
    uncertain: ["Worked out from your recorded activity with HUMANX's published rules (see My learning → How it's worked out). Only answers count as evidence of understanding."],
    sources: [],
    actions: recs.flatMap((r) => (r.topic && getTopic(r.topic) && topicHref(getTopic(r.topic)!) ? [{ type: "startKnowledgeCheck" as const, topic: r.topic }] : [])).slice(0, 2),
  };
}
