import type { SystemId } from "@/types/anatomy";
import { getTopic, topicHref, type TopicKey } from "@/data/topics";
import { SYSTEM_BY_ID } from "@/data/systems";
import { isAssessment, isResearch, paperIdsOf, type EventKind, type LearningEvent, type World } from "./events";
import { PATHS, pathProgress, type PathProgress } from "./paths";
import { PROFILE_BY_ID } from "@/data/diseaseProfiles";
import { SEQUENCE_BY_ID } from "@/features/dissection/content/sequences";
import { SIM_BY_ID } from "@/features/living-human/content";
import type { SimId } from "@/features/living-human/simStore";
import { TOURS, type TourId } from "@/features/tour-guide/tourSteps";

/**
 * Everything HUMANX says about a student's progress, computed from their events with fixed,
 * published rules. No hidden scores: each number can be traced back to the events behind it.
 * Pure functions, shared by the browser and the server (the AI tutor's context).
 */

const DAY = 86_400_000;
/** Local calendar day, as a number, so streaks follow the student's own midnight. */
export const dayOf = (t: number, offsetMin = new Date(t).getTimezoneOffset()) => Math.floor((t - offsetMin * 60_000) / DAY);

// ---------------------------------------------------------------- XP

/** The whole XP table. Shown to students under "How XP works". */
export const XP_RULES: { kind: EventKind; xp: number; note: string }[] = [
  { kind: "explored", xp: 2, note: "first look at a structure, system, condition or simulation" },
  { kind: "answered", xp: 5, note: "a correct answer (wrong answers earn nothing, but count for revision)" },
  { kind: "quiz_completed", xp: 10, note: "finishing a HUMANX Intelligence quiz" },
  { kind: "revision_completed", xp: 10, note: "finishing a revision quiz" },
  { kind: "tour_completed", xp: 20, note: "finishing a guided tour, once per tour" },
  { kind: "simulation_completed", xp: 20, note: "answering every question in a Living Human lesson, once per simulation" },
  { kind: "guide_completed", xp: 25, note: "finishing a guided dissection, once per guide" },
  { kind: "investigation_completed", xp: 20, note: "finishing a Pathology Lab investigation, once per condition" },
  { kind: "pathology_tour_completed", xp: 15, note: "finishing a condition tour, once per condition" },
  { kind: "tutor_question", xp: 0, note: "asking the AI tutor (recorded as activity, never rewarded)" },
  { kind: "paper_opened", xp: 0, note: "opening a paper in the Research Lab (activity, never rewarded)" },
  { kind: "abstract_reviewed", xp: 2, note: "keeping a paper's abstract open for 45 seconds, once per paper" },
  { kind: "research_notes_created", xp: 3, note: "writing your first note on a saved paper, once per paper (the note itself is never recorded)" },
  { kind: "paper_comparison_completed", xp: 5, note: "studying 2–4 papers side by side for 30 seconds, once per set of papers" },
  { kind: "research_knowledge_check_completed", xp: 10, note: "answering every reading exercise on a paper, once per paper" },
];
const XP: Record<EventKind, number> = Object.fromEntries(XP_RULES.map((r) => [r.kind, r.xp])) as Record<EventKind, number>;
const ONCE: EventKind[] = ["explored", "tour_completed", "simulation_completed", "guide_completed", "investigation_completed", "pathology_tour_completed", "abstract_reviewed", "research_notes_created", "paper_comparison_completed", "research_knowledge_check_completed"];

/** Days count towards streaks only for real learning: not for asking the tutor or merely opening a paper. */
const countsForStreak = (e: LearningEvent) => e.kind !== "tutor_question" && e.kind !== "paper_opened";

export function xpOf(events: readonly LearningEvent[]): number {
  const seen = new Set<string>();
  let total = 0;
  for (const e of events) {
    if (ONCE.includes(e.kind)) {
      const k = `${e.kind}:${e.ref}`;
      if (seen.has(k)) continue;
      seen.add(k);
    }
    if (e.kind === "answered" && !e.correct) continue;
    total += XP[e.kind];
  }
  return total;
}

// ---------------------------------------------------------------- streak

export interface Streak {
  current: number;
  longest: number;
  /** Days with any recorded learning, most recent first (local day numbers). */
  days: number[];
  activeToday: boolean;
}
export function streakOf(events: readonly LearningEvent[], now = Date.now()): Streak {
  const days = [...new Set(events.filter(countsForStreak).map((e) => dayOf(e.at)))].sort((a, b) => b - a);
  const today = dayOf(now);
  let longest = 0;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && days[i - 1] - days[i] === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  let current = 0;
  // A streak is still alive until the end of the day after the last active day.
  if (days.length && today - days[0] <= 1) {
    current = 1;
    while (current < days.length && days[current - 1] - days[current] === 1) current++;
  }
  return { current, longest, days, activeToday: days[0] === today };
}

// ---------------------------------------------------------------- mastery

export type MasteryStatus = "not-enough" | "needs-work" | "developing" | "strong";
export const STATUS_LABEL: Record<MasteryStatus, string> = { "not-enough": "Not enough evidence", "needs-work": "Needs work", developing: "Developing", strong: "Strong" };
/** The rules, in the words shown to students. */
export const MASTERY_RULES = [
  "Only answers count: looking at a structure is activity, not evidence of understanding.",
  "Fewer than 3 answers on a topic: not enough evidence to judge.",
  "Needs work: under 60% of the latest 10 answers right, or the same question missed twice in a row.",
  "Strong: at least 80% of the latest 10 answers right, from 5 answers or more.",
  "Developing: everything in between.",
];

export interface TopicMastery {
  topic: TopicKey;
  title: string;
  system: SystemId;
  answers: number;
  right: number;
  /** Over the latest 10 answers. */
  recent: { right: number; total: number };
  status: MasteryStatus;
  reason: string;
  lastAt: number;
}

function judge(list: LearningEvent[]): { status: MasteryStatus; reason: string; recent: { right: number; total: number } } {
  const recent = list.slice(-10);
  const right = recent.filter((e) => e.correct).length;
  const r = { right, total: recent.length };
  if (list.length < 3) return { status: "not-enough", reason: `${list.length} answer${list.length === 1 ? "" : "s"} so far; HUMANX needs at least 3 before judging.`, recent: r };
  // The same question answered wrong on its last two attempts.
  const byRef = new Map<string, boolean[]>();
  for (const e of list) byRef.set(e.ref, [...(byRef.get(e.ref) ?? []), !!e.correct]);
  const stuck = [...byRef.values()].some((v) => v.length >= 2 && !v[v.length - 1] && !v[v.length - 2]);
  const pct = right / recent.length;
  if (pct < 0.6) return { status: "needs-work", reason: `${right} of your latest ${recent.length} answers were right (under 60%).`, recent: r };
  if (stuck) return { status: "needs-work", reason: "You missed the same question twice in a row.", recent: r };
  if (pct >= 0.8 && list.length >= 5) return { status: "strong", reason: `${right} of your latest ${recent.length} answers were right.`, recent: r };
  return { status: "developing", reason: `${right} of your latest ${recent.length} answers were right.`, recent: r };
}

export function masteryOf(events: readonly LearningEvent[]): TopicMastery[] {
  const by = new Map<TopicKey, LearningEvent[]>();
  for (const e of events) if (e.kind === "answered" && e.topic) by.set(e.topic, [...(by.get(e.topic) ?? []), e]);
  return [...by.entries()].flatMap(([topic, list]) => {
    const t = getTopic(topic);
    if (!t) return [];
    return [{ topic, title: t.title, system: t.system, answers: list.length, right: list.filter((e) => e.correct).length, lastAt: list[list.length - 1].at, ...judge(list) }];
  });
}

export interface SystemMastery {
  system: SystemId;
  name: string;
  answers: number;
  right: number;
  status: MasteryStatus;
  reason: string;
}
export function systemMastery(events: readonly LearningEvent[]): SystemMastery[] {
  const by = new Map<SystemId, LearningEvent[]>();
  for (const e of events) if (e.kind === "answered" && e.system) by.set(e.system, [...(by.get(e.system) ?? []), e]);
  return [...by.entries()].map(([system, list]) => ({ system, name: SYSTEM_BY_ID[system].name, answers: list.length, right: list.filter((e) => e.correct).length, ...judge(list) })).sort((a, b) => b.answers - a.answers);
}

// ---------------------------------------------------------------- revision

/** Days until the next review, by box. A fixed schedule (Leitner boxes), not a model of memory. */
export const INTERVALS = [1, 3, 7, 14, 30];
export const PASS = 0.7;
export const REVISION_RULES = [
  "Every topic you answer questions on joins your revision schedule.",
  `Each day's answers on a topic count as one review: ${PASS * 100}% or more right moves the topic up a box; less sends it back to the first.`,
  `Boxes come back after ${INTERVALS.join(", ")} days.`,
  "This is a fixed schedule, not a prediction of what you remember.",
];

export interface RevisionItem {
  topic: TopicKey;
  title: string;
  box: number;
  /** Local day number when it is due. */
  dueDay: number;
  due: boolean;
  overdueDays: number;
  lastResult: { right: number; total: number };
  reviews: number;
}
export function revisionQueue(events: readonly LearningEvent[], now = Date.now()): RevisionItem[] {
  const by = new Map<TopicKey, Map<number, LearningEvent[]>>();
  for (const e of events) {
    if (e.kind !== "answered" || !e.topic) continue;
    const days = by.get(e.topic) ?? new Map<number, LearningEvent[]>();
    const d = dayOf(e.at);
    days.set(d, [...(days.get(d) ?? []), e]);
    by.set(e.topic, days);
  }
  const today = dayOf(now);
  return [...by.entries()]
    .flatMap(([topic, days]) => {
      const t = getTopic(topic);
      if (!t) return [];
      let box = 0;
      let last = { right: 0, total: 0 };
      let lastDay = 0;
      const order = [...days.keys()].sort((a, b) => a - b);
      for (const d of order) {
        const list = days.get(d)!;
        const right = list.filter((e) => e.correct).length;
        last = { right, total: list.length };
        box = right / list.length >= PASS ? Math.min(box + 1, INTERVALS.length - 1) : 0;
        lastDay = d;
      }
      // After a failed review the topic comes back the next day; after a pass, after its box's interval.
      const passed = last.right / last.total >= PASS;
      const dueDay = lastDay + (passed ? INTERVALS[box] : INTERVALS[0]);
      return [{ topic, title: t.title, box: passed ? box : 0, dueDay, due: dueDay <= today, overdueDays: Math.max(0, today - dueDay), lastResult: last, reviews: order.length }];
    })
    .sort((a, b) => a.dueDay - b.dueDay);
}

// ---------------------------------------------------------------- achievements

export interface Achievement {
  id: "first-discovery" | "system-explorer" | "deep-diver" | "pathology-investigator" | "anatomy-specialist" | "consistency" | "evidence-reader";
  title: string;
  criterion: string;
  earned: boolean;
  /** When the condition was first met (the event that completed it). */
  at: number | null;
  /** What it is based on, in words: "Heart, Lungs, Brain…". */
  evidence: string;
  progress: { have: number; need: number };
}

const firstN = <T>(list: T[], n: number) => (list.length >= n ? list[n - 1] : undefined);

export function achievementsOf(events: readonly LearningEvent[]): Achievement[] {
  const looks = events.filter((e) => e.kind === "explored");
  // System Explorer: structures looked at in 5 different body systems.
  const systemFirst = new Map<SystemId, LearningEvent>();
  for (const e of looks) if (e.system && !systemFirst.has(e.system)) systemFirst.set(e.system, e);
  const systems = [...systemFirst.values()];
  const guides = events.filter((e, i, a) => e.kind === "guide_completed" && a.findIndex((x) => x.kind === e.kind && x.ref === e.ref) === i);
  const insideTour = events.find((e) => e.kind === "tour_completed" && e.ref === "inside");
  const deep = [...guides, ...(insideTour ? [insideTour] : [])].sort((a, b) => a.at - b.at);
  const investigations = events.filter((e, i, a) => e.kind === "investigation_completed" && a.findIndex((x) => x.kind === e.kind && x.ref === e.ref) === i);
  // Anatomy Specialist: in one system, 10+ answers with at least 80% of the latest 10 right.
  let specialist: { name: string; at: number; right: number } | null = null;
  let bestTotal = 0;
  const bySystem = new Map<SystemId, LearningEvent[]>();
  for (const e of events) {
    if (e.kind !== "answered" || !e.system) continue;
    const list = [...(bySystem.get(e.system) ?? []), e];
    bySystem.set(e.system, list);
    const recent = list.slice(-10);
    bestTotal = Math.max(bestTotal, Math.min(list.length, 10));
    if (!specialist && list.length >= 10 && recent.filter((x) => x.correct).length >= 8) specialist = { name: SYSTEM_BY_ID[e.system].name, at: e.at, right: recent.filter((x) => x.correct).length };
  }
  // Consistency: learning on 5 consecutive days (at any time).
  const days = [...new Set(events.filter(countsForStreak).map((e) => dayOf(e.at)))].sort((a, b) => a - b);
  let run = 0;
  let best = 0;
  let consistentDay: number | null = null;
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && days[i] - days[i - 1] === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    if (run >= 5 && consistentDay === null) consistentDay = days[i];
  }
  const consistentAt = consistentDay === null ? null : (events.find((e) => dayOf(e.at) === consistentDay)?.at ?? null);
  const names = (list: LearningEvent[]) => list.map((e) => getTopic(e.topic)?.title ?? e.ref);
  // Evidence Reader: the reading exercises on 3 different papers, each with at least two thirds right.
  const good = (e: LearningEvent) => e.kind === "research_knowledge_check_completed" && (e.score ?? 0) >= 2 / 3;
  const read = events.filter((e, i, a) => good(e) && a.findIndex((x) => good(x) && x.ref === e.ref) === i);
  const sysNames = systems.map((e) => SYSTEM_BY_ID[e.system!].name);

  return [
    { id: "first-discovery", title: "First Discovery", criterion: "Look closely at your first structure.", earned: looks.length > 0, at: looks[0]?.at ?? null, evidence: looks[0] ? `${getTopic(looks[0].ref)?.title ?? looks[0].ref}` : "", progress: { have: Math.min(looks.length, 1), need: 1 } },
    { id: "system-explorer", title: "System Explorer", criterion: "Look at structures from 5 different body systems.", earned: systems.length >= 5, at: firstN(systems, 5)?.at ?? null, evidence: sysNames.join(", "), progress: { have: Math.min(systems.length, 5), need: 5 } },
    { id: "deep-diver", title: "Deep Diver", criterion: "Finish a guided dissection or the journey inside the body.", earned: deep.length > 0, at: deep[0]?.at ?? null, evidence: deep.map(eventTitle).join(", "), progress: { have: Math.min(deep.length, 1), need: 1 } },
    { id: "pathology-investigator", title: "Pathology Investigator", criterion: "Finish 3 Pathology Lab investigations.", earned: investigations.length >= 3, at: firstN(investigations, 3)?.at ?? null, evidence: names(investigations).join(", "), progress: { have: Math.min(investigations.length, 3), need: 3 } },
    { id: "anatomy-specialist", title: "Anatomy Specialist", criterion: "Answer 10 or more questions on one system, with at least 8 of the latest 10 right.", earned: !!specialist, at: specialist?.at ?? null, evidence: specialist ? `${specialist.name}: ${specialist.right} of the latest 10 right` : "", progress: { have: specialist ? 10 : bestTotal, need: 10 } },
    { id: "evidence-reader", title: "Evidence Reader", criterion: "Answer the reading exercises on 3 different papers, with at least two thirds right each time.", earned: read.length >= 3, at: firstN(read, 3)?.at ?? null, evidence: read.map((e) => paperLabel(e.ref)).join(", "), progress: { have: Math.min(read.length, 3), need: 3 } },
    { id: "consistency", title: "Consistency", criterion: "Learn on 5 days in a row.", earned: consistentDay !== null, at: consistentAt, evidence: best ? `Longest run: ${best} day${best === 1 ? "" : "s"}` : "", progress: { have: Math.min(best, 5), need: 5 } },
  ];
}

// ---------------------------------------------------------------- analytics

export const WORLD_LABEL: Record<World, string> = {
  hub: "World Hub",
  explorer: "Body Explorer",
  journey: "Journey",
  living: "Living Human",
  dissection: "Dissection Lab",
  pathology: "Pathology Lab",
  arena: "Challenge Arena",
  intelligence: "HUMANX Intelligence",
  immersive: "Immersive Mode",
  learning: "Learning",
  library: "Library",
  course: "Courses",
  research: "Research Lab",
};

export interface Analytics {
  /** What the student did (not a measure of understanding). */
  activity: { total: number; byWorld: { world: World; count: number }[]; byDay: { day: number; count: number }[]; structures: number; completions: number };
  /** How the student did on questions. */
  assessment: { answers: number; right: number; bySystem: SystemMastery[] };
  /** Research Lab: reading activity, and reading exercises (which test reading research, not anatomy). */
  research: { papers: number; abstracts: number; notes: number; comparisons: number; checks: number; checkAverage: number | null };
}
export function analyticsOf(events: readonly LearningEvent[], now = Date.now(), days = 14): Analytics {
  const activity = events.filter((e) => !isAssessment(e) || e.kind === "investigation_completed");
  const byWorld = new Map<World, number>();
  for (const e of events) byWorld.set(e.world, (byWorld.get(e.world) ?? 0) + 1);
  const today = dayOf(now);
  const byDay = Array.from({ length: days }, (_, i) => ({ day: today - (days - 1 - i), count: 0 }));
  for (const e of events) {
    const slot = byDay.find((d) => d.day === dayOf(e.at));
    if (slot) slot.count++;
  }
  const answers = events.filter((e) => e.kind === "answered");
  return {
    activity: {
      total: activity.length,
      byWorld: [...byWorld.entries()].map(([world, count]) => ({ world, count })).sort((a, b) => b.count - a.count),
      byDay,
      structures: new Set(events.filter((e) => e.kind === "explored").map((e) => e.ref)).size,
      completions: events.filter((e) => e.kind.endsWith("_completed")).length,
    },
    assessment: { answers: answers.length, right: answers.filter((e) => e.correct).length, bySystem: systemMastery(events) },
    research: researchSummary(events),
  };
}

const distinctRefs = (events: readonly LearningEvent[], kind: EventKind) => new Set(events.filter((e) => e.kind === kind).map((e) => e.ref)).size;
function researchSummary(events: readonly LearningEvent[]): Analytics["research"] {
  const checks = events.filter((e) => e.kind === "research_knowledge_check_completed");
  return {
    papers: distinctRefs(events, "paper_opened"),
    abstracts: distinctRefs(events, "abstract_reviewed"),
    notes: distinctRefs(events, "research_notes_created"),
    comparisons: distinctRefs(events, "paper_comparison_completed"),
    checks: checks.length,
    checkAverage: checks.length ? checks.reduce((n, e) => n + (e.score ?? 0), 0) / checks.length : null,
  };
}

// ---------------------------------------------------------------- recommendations

export interface Recommendation {
  id: string;
  title: string;
  /** Why HUMANX suggests it, from the student's own record. */
  reason: string;
  href: string | null;
  kind: "revise" | "practise" | "continue" | "assess" | "start";
  topic: TopicKey | null;
}

export function recommendationsOf(events: readonly LearningEvent[], now = Date.now(), max = 4): Recommendation[] {
  const out: Recommendation[] = [];
  const add = (r: Recommendation) => {
    if (!out.some((x) => x.id === r.id || (r.topic && x.topic === r.topic))) out.push(r);
  };
  const due = revisionQueue(events, now).filter((r) => r.due);
  for (const r of due.slice(0, 2))
    add({
      id: `revise:${r.topic}`,
      kind: "revise",
      topic: r.topic,
      title: `Review ${r.title}`,
      reason: `Due ${r.overdueDays ? `${r.overdueDays} day${r.overdueDays === 1 ? "" : "s"} ago` : "today"} on your revision schedule; last time ${r.lastResult.right} of ${r.lastResult.total} were right.`,
      href: `/learning?revise=${encodeURIComponent(r.topic)}`,
    });
  const weak = masteryOf(events).filter((m) => m.status === "needs-work").sort((a, b) => b.lastAt - a.lastAt);
  for (const m of weak.slice(0, 2)) {
    const t = getTopic(m.topic)!;
    add({ id: `practise:${m.topic}`, kind: "practise", topic: m.topic, title: `Look again at ${m.title}, then practise`, reason: m.reason, href: topicHref(t) });
  }
  const paths: PathProgress[] = PATHS.map((p) => pathProgress(p, events));
  const active = paths.filter((p) => p.started && !p.done).sort((a, b) => b.fraction - a.fraction)[0];
  if (active && active.current !== null) {
    const next = active.stages[active.current].activities.find((a) => !a.done);
    if (next) add({ id: `path:${active.path.id}`, kind: "continue", topic: null, title: next.label, reason: `Next step in ${active.path.title} (${Math.round(active.fraction * 100)}% done): ${next.criterion}`, href: next.href });
  }
  // Reading exercises done badly: try them again a day later (spaced, like revision). Latest attempt per paper.
  const lastCheck = new Map<string, LearningEvent>();
  for (const e of events) if (e.kind === "research_knowledge_check_completed") lastCheck.set(e.ref, e);
  const retry = [...lastCheck.values()].filter((e) => (e.score ?? 1) < 0.6 && dayOf(now) - dayOf(e.at) >= 1).sort((a, b) => a.at - b.at)[0];
  if (retry)
    add({
      id: `reread:${retry.ref}`,
      kind: "revise",
      topic: null,
      title: `Try the reading exercises on ${paperLabel(retry.ref)} again`,
      reason: `Last time ${Math.round((retry.score ?? 0) * 100)}% were right. These exercises test reading the paper, not anatomy.`,
      href: `/research/paper/${retry.ref}`,
    });
  // Explored (in 3D, or read about in the Research Lab) but never assessed. Reading is not understanding.
  const answered = new Set(events.filter((e) => e.kind === "answered" && e.topic).map((e) => e.topic));
  const looked = [...new Set(events.filter((e) => (e.kind === "explored" || e.kind === "abstract_reviewed") && e.topic?.startsWith("organ:")).map((e) => e.topic!))].filter((t) => !answered.has(t));
  if (looked.length)
    add({
      id: "assess:explored",
      kind: "assess",
      topic: null,
      title: "Test what you've explored",
      reason: `You've looked at ${looked.slice(0, 3).map((t) => getTopic(t)?.title).join(", ")}${looked.length > 3 ? ` and ${looked.length - 3} more` : ""} but haven't answered questions on ${looked.length === 1 ? "it" : "them"} yet.`,
      href: "/arena",
    });
  if (!events.length || !paths.some((p) => p.started)) {
    const f = paths[0];
    add({ id: "start:foundations", kind: "start", topic: null, title: `Start ${f.path.title}`, reason: events.length ? "You haven't started a learning path yet; this one covers the whole body." : "Nothing is recorded yet. This path starts with a guided tour of the whole body.", href: `/learning?path=${f.path.id}` });
  }
  return out.slice(0, max);
}

// ---------------------------------------------------------------- recent

export interface RecentItem {
  at: number;
  text: string;
  world: World;
  href: string | null;
}
const VERB: Partial<Record<EventKind, string>> = {
  explored: "Looked at",
  quiz_completed: "Quiz on",
  revision_completed: "Revised",
  tour_completed: "Finished the tour",
  simulation_completed: "Finished the simulation",
  guide_completed: "Finished the guided dissection",
  investigation_completed: "Investigated",
  pathology_tour_completed: "Followed the condition tour",
  tutor_question: "Asked the tutor about",
  paper_opened: "Opened",
  abstract_reviewed: "Read the abstract of",
  research_notes_created: "Wrote notes on",
  paper_comparison_completed: "Compared",
  research_knowledge_check_completed: "Reading exercises on",
};
/** Latest things done, newest first, with individual answers grouped into one line per session. */
export function recentOf(events: readonly LearningEvent[], titles: (e: LearningEvent) => string, max = 12): RecentItem[] {
  const out: RecentItem[] = [];
  let group: { at: number; right: number; total: number; world: World } | null = null;
  const close = () => {
    if (group) out.push({ at: group.at, text: `Answered ${group.total} question${group.total === 1 ? "" : "s"} (${group.right} right)`, world: group.world, href: null });
    group = null;
  };
  for (const e of [...events].reverse()) {
    if (e.kind === "answered") {
      if (group && group.world === e.world && group.at - e.at < 30 * 60_000) {
        group.total++;
        group.right += e.correct ? 1 : 0;
      } else {
        close();
        group = { at: e.at, right: e.correct ? 1 : 0, total: 1, world: e.world };
      }
      continue;
    }
    close();
    const verb = VERB[e.kind];
    if (!verb) continue;
    const score = e.score !== null && e.kind !== "simulation_completed" ? ` (${Math.round(e.score * 100)}%)` : "";
    const t = getTopic(e.topic);
    const href = isResearch(e) ? (e.kind === "paper_comparison_completed" ? "/research?tab=compare" : `/research/paper/${e.ref}`) : t ? topicHref(t) : null;
    out.push({ at: e.at, text: `${verb} ${titles(e)}${score}`, world: e.world, href });
    if (out.length >= max) break;
  }
  close();
  return out.slice(0, max);
}

/** A readable name for what an event was about. */
export function eventTitle(e: LearningEvent): string {
  switch (e.kind) {
    case "tour_completed":
      return TOURS[e.ref as TourId]?.title ?? e.ref;
    case "guide_completed":
      return SEQUENCE_BY_ID[e.ref]?.title ?? e.ref;
    case "simulation_completed":
      return SIM_BY_ID[e.ref as SimId]?.title ?? e.ref;
    case "investigation_completed":
    case "pathology_tour_completed":
      return PROFILE_BY_ID[e.ref]?.name ?? e.ref;
    case "tutor_question":
      return e.ref === "general" ? "anatomy" : (getTopic(e.ref)?.title ?? e.ref);
    case "paper_opened":
    case "abstract_reviewed":
    case "research_notes_created":
    case "research_knowledge_check_completed":
    case "paper_comparison_completed":
      return listOf(paperIdsOf(e).map(paperLabel));
    default:
      return getTopic(e.topic ?? e.ref)?.title ?? e.ref;
  }
}

/** A paper by its identifier (titles are not part of the learning record): "PMID 39895436". */
export function paperLabel(id: string): string {
  const cut = id.indexOf("-");
  const kind = id.slice(0, cut);
  const value = id.slice(cut + 1);
  return kind === "pmid" ? `PMID ${value}` : kind === "nbk" ? `Bookshelf ${value}` : value;
}

/** "A", "A and B", "A, B and C". */
export const listOf = (items: string[]) => (items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);
