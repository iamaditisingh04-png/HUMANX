import { ALL_TOPICS, getTopic, organTopic, type TopicKey } from "@/data/topics";
import type { Progress as DissectionProgress } from "@/features/dissection/labStore";
import type { LabProgress } from "@/features/pathology-lab/labStore";
import type { Attempt, Lesson } from "./learningStore";

/** Adds up what the student has really done, across every world. Nothing is estimated. */
export interface Totals {
  explored: Set<TopicKey>;
  topics: number;
  lessons: { title: string; topic: TopicKey | null; at: number | null }[];
  correct: number;
  answered: number;
}

interface Records {
  explored: Record<string, unknown>;
  lessons: Record<string, Lesson>;
  attempts: Attempt[];
  dissection: DissectionProgress;
  pathology: LabProgress;
  /** Titles of guided dissections, by id. */
  guideTitle: (id: string) => string | null;
}

export function totals(r: Records): Totals {
  const keys = [...Object.keys(r.explored), ...r.dissection.examined.map(organTopic)];
  const disease = (id: string) => getTopic(`disease:${id}`);
  const lessons: Totals["lessons"] = [
    ...Object.values(r.lessons),
    ...r.dissection.completed.flatMap((id) => {
      const title = r.guideTitle(id);
      return title ? [{ title: `Guided dissection: ${title}`, topic: null, at: null }] : [];
    }),
    ...r.pathology.tours.flatMap((id) => {
      const t = disease(id);
      return t ? [{ title: `Pathology tour: ${t.title}`, topic: t.key, at: null }] : [];
    }),
    ...Object.keys(r.pathology.investigated).flatMap((id) => {
      const t = disease(id);
      return t ? [{ title: `Investigation: ${t.title}`, topic: t.key, at: null }] : [];
    }),
  ];
  const challenges = Object.values(r.pathology.challenges);
  const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);
  return {
    explored: new Set(keys.flatMap((k) => getTopic(k)?.key ?? [])),
    topics: ALL_TOPICS.length,
    lessons: lessons.sort((a, b) => (b.at ?? 0) - (a.at ?? 0)),
    correct: sum(r.attempts.map((a) => a.correct)) + r.dissection.correct + sum(challenges.map((c) => c.correct)),
    answered: sum(r.attempts.map((a) => a.total)) + r.dissection.answered + sum(challenges.map((c) => c.asked)),
  };
}

/** The best result for one topic, or null if it was never quizzed. */
export function bestAttempt(topic: TopicKey, attempts: readonly Attempt[]): Attempt | null {
  return attempts.filter((a) => a.topic === topic).reduce<Attempt | null>((best, a) => (!best || a.correct / a.total >= best.correct / best.total ? a : best), null);
}

/** A revision summary made only of the student's own saved words: headings and first sentences. */
export function extract(notes: readonly { title: string; body: string }[]): string {
  return notes
    .map((n) => {
      const lines = n.body
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l.startsWith("- ") || / /.test(l));
      const points = lines.filter((l) => l.startsWith("- "));
      const first = (points.length ? points : lines).slice(0, 3).map((l) => `- ${/^.*?[.!?](?=\s|$)/.exec(l.replace(/^- /, ""))?.[0] ?? l.replace(/^- /, "").slice(0, 200)}`);
      return [n.title, ...first].join("\n");
    })
    .join("\n\n");
}
