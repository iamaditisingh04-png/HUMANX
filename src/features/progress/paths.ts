import type { SystemId } from "@/types/anatomy";
import { getTopic, topicHref, type TopicKey } from "@/data/topics";
import { PROFILE_BY_ID } from "@/data/diseaseProfiles";
import { SEQUENCE_BY_ID } from "@/features/dissection/content/sequences";
import { SIM_BY_ID } from "@/features/living-human/content";
import type { SimId } from "@/features/living-human/simStore";
import { TOURS, type TourId } from "@/features/tour-guide/tourSteps";
import type { LearningEvent } from "./events";

/**
 * Learning paths. Every activity points at content that already exists in one of the seven worlds
 * (a tour, a structure in the model, a Living Human simulation, a guided dissection, a Pathology Lab
 * investigation, or Arena questions); tests check each reference. Completion is worked out from the
 * student's recorded events only.
 */
export type Activity =
  | { type: "tour"; id: TourId }
  | { type: "explore"; topics: TopicKey[]; need: number }
  | { type: "simulation"; id: SimId }
  | { type: "guide"; id: string }
  | { type: "investigation"; ids: string[]; need: number }
  | { type: "pathology-tour"; ids: string[]; need: number }
  /** Answers about these systems (or topic kinds): at least `answers`, and the latest ones at least `accuracy` right. */
  | { type: "check"; systems: SystemId[] | null; diseases?: boolean; answers: number; accuracy: number };

export interface Stage {
  title: string;
  activities: Activity[];
}
export interface LearningPath {
  id: string;
  title: string;
  summary: string;
  objectives: string[];
  stages: Stage[];
}

const organs = (...ids: string[]) => ids.map((id) => `organ:${id}` as TopicKey);

export const PATHS: readonly LearningPath[] = [
  {
    id: "foundations",
    title: "Foundations of Human Anatomy",
    summary: "The whole body, system by system, and where the major organs sit.",
    objectives: ["Name the main body systems and what each does.", "Locate major organs in the body and relative to each other.", "Use anatomical directions (superior, anterior, lateral…) to describe where structures are."],
    stages: [
      { title: "Tour the whole body", activities: [{ type: "tour", id: "full" }] },
      { title: "Look closely at key organs", activities: [{ type: "explore", topics: organs("heart", "lung", "brain", "liver", "kidney", "femur"), need: 4 }] },
      { title: "Go inside the body", activities: [{ type: "tour", id: "inside" }] },
      { title: "Check yourself", activities: [{ type: "check", systems: null, answers: 8, accuracy: 0.7 }] },
    ],
  },
  {
    id: "cardiovascular",
    title: "Cardiovascular System Mastery",
    summary: "The heart as a pump, the great vessels and the two circulations.",
    objectives: ["Describe the heart's position and chambers.", "Trace blood through the pulmonary and systemic circulations.", "Explain the phases of the cardiac cycle."],
    stages: [
      { title: "The cardiovascular tour", activities: [{ type: "tour", id: "cardiovascular" }] },
      { title: "Heart and aorta up close", activities: [{ type: "explore", topics: organs("heart", "aorta"), need: 2 }] },
      { title: "The living heart", activities: [{ type: "simulation", id: "heartbeat" }, { type: "simulation", id: "circulation" }] },
      { title: "Dissect the heart and lungs", activities: [{ type: "guide", id: "heart-lungs" }] },
      { title: "Cardiovascular check", activities: [{ type: "check", systems: ["cardiovascular"], answers: 8, accuracy: 0.75 }] },
    ],
  },
  {
    id: "nervous",
    title: "Nervous System Exploration",
    summary: "The brain, the spinal cord and how signals travel.",
    objectives: ["Identify the brain's main parts shown in the model and the spinal cord.", "Follow a motor and a sensory pathway.", "Relate the nervous system to the skeleton that protects it."],
    stages: [
      { title: "The nervous system tour", activities: [{ type: "tour", id: "nervous" }] },
      { title: "Brain and spinal cord", activities: [{ type: "explore", topics: organs("brain", "spinal_cord"), need: 2 }] },
      { title: "Signals in motion", activities: [{ type: "simulation", id: "neural" }] },
      { title: "Dissect the brain and spine", activities: [{ type: "guide", id: "brain-spine" }] },
      { title: "Nervous system check", activities: [{ type: "check", systems: ["nervous"], answers: 6, accuracy: 0.75 }] },
    ],
  },
  {
    id: "respiratory",
    title: "Respiratory System",
    summary: "The airway, the lungs and the mechanics of breathing.",
    objectives: ["Trace the airway from the trachea to the lungs.", "Explain how the diaphragm and ribs change lung volume.", "Describe where gas exchange happens."],
    stages: [
      { title: "The respiratory tour", activities: [{ type: "tour", id: "respiratory" }] },
      { title: "Lungs and trachea", activities: [{ type: "explore", topics: organs("lung", "trachea"), need: 2 }] },
      { title: "Breathing in motion", activities: [{ type: "simulation", id: "breathing" }] },
      { title: "Respiratory check", activities: [{ type: "check", systems: ["respiratory"], answers: 6, accuracy: 0.75 }] },
    ],
  },
  {
    id: "musculoskeletal",
    title: "Musculoskeletal Anatomy",
    summary: "Bones, muscles and how they move the body.",
    objectives: ["Name the major bones of the limbs and trunk.", "Relate muscles to the bones they move.", "Explain how a muscle contracts."],
    stages: [
      { title: "The skeleton", activities: [{ type: "tour", id: "skeletal" }] },
      { title: "Muscles and movement", activities: [{ type: "tour", id: "muscular" }] },
      { title: "Bones and muscles up close", activities: [{ type: "explore", topics: organs("femur", "humerus", "pelvis", "biceps_brachii", "quadriceps"), need: 4 }] },
      { title: "Contraction in motion", activities: [{ type: "simulation", id: "muscle" }] },
      { title: "Dissect the upper limb", activities: [{ type: "guide", id: "upper-limb" }] },
      { title: "Musculoskeletal check", activities: [{ type: "check", systems: ["skeletal", "muscular"], answers: 8, accuracy: 0.75 }] },
    ],
  },
  {
    id: "pathology",
    title: "Introduction to Human Pathology",
    summary: "How disease changes normal anatomy, through HUMANX's sourced condition profiles.",
    objectives: ["Explain how a condition changes the structures it affects.", "Compare healthy and affected anatomy.", "Connect conditions to the systems they belong to."],
    stages: [
      { title: "Follow a condition step by step", activities: [{ type: "pathology-tour", ids: ["atherosclerosis", "asthma", "kidney_stones", "cirrhosis"], need: 1 }] },
      { title: "Investigate two conditions", activities: [{ type: "investigation", ids: ["atherosclerosis", "coronary_artery_disease", "asthma", "copd", "pneumonia", "cirrhosis", "kidney_stones"], need: 2 }] },
      { title: "Pathology check", activities: [{ type: "check", systems: null, diseases: true, answers: 6, accuracy: 0.7 }] },
    ],
  },
];

export const pathById = (id: string | null | undefined) => PATHS.find((p) => p.id === id) ?? null;

// ---------------------------------------------------------------- progress

export interface ActivityProgress {
  activity: Activity;
  done: boolean;
  /** e.g. 2 of 4 explored, or 5 of 8 answers. */
  have: number;
  need: number;
  /** What completion requires, in words. */
  criterion: string;
  label: string;
  href: string | null;
  /** For checks: the recent accuracy, if there are answers. */
  accuracy: number | null;
}

/** Latest answers about a set of systems (or condition topics). */
function checkAnswers(a: Extract<Activity, { type: "check" }>, events: readonly LearningEvent[]) {
  return events.filter((e) => e.kind === "answered" && (a.diseases ? e.topic?.startsWith("disease:") : !a.systems || (e.system !== null && a.systems.includes(e.system))));
}

export function activityProgress(a: Activity, events: readonly LearningEvent[]): ActivityProgress {
  const has = (kind: LearningEvent["kind"], ref: string) => events.some((e) => e.kind === kind && e.ref === ref);
  const count = (kind: LearningEvent["kind"], ids: string[]) => new Set(events.filter((e) => e.kind === kind && ids.includes(e.ref)).map((e) => e.ref)).size;
  switch (a.type) {
    case "tour": {
      const done = has("tour_completed", a.id);
      return { activity: a, done, have: +done, need: 1, criterion: "Finish the tour to its last step.", label: `Tour: ${TOURS[a.id].title}`, href: `/explorer?tour=${a.id}`, accuracy: null };
    }
    case "explore": {
      const seen = new Set(events.filter((e) => e.kind === "explored").map((e) => e.ref));
      const have = a.topics.filter((t) => seen.has(t)).length;
      const names = a.topics.map((t) => getTopic(t)?.title ?? t);
      const next = a.topics.find((t) => !seen.has(t));
      const topic = next ? getTopic(next) : null;
      return { activity: a, done: have >= a.need, have: Math.min(have, a.need), need: a.need, criterion: `Look at ${a.need} of: ${names.join(", ")} (a few seconds each).`, label: `Explore ${names.slice(0, 3).join(", ")}${names.length > 3 ? "…" : ""}`, href: topic ? topicHref(topic) : null, accuracy: null };
    }
    case "simulation": {
      const done = has("simulation_completed", a.id);
      return { activity: a, done, have: +done, need: 1, criterion: "Answer every question in the simulation's lesson.", label: `Living Human: ${SIM_BY_ID[a.id].title}`, href: `/living?sim=${a.id}`, accuracy: null };
    }
    case "guide": {
      const done = has("guide_completed", a.id);
      return { activity: a, done, have: +done, need: 1, criterion: "Finish the guided dissection.", label: `Dissection: ${SEQUENCE_BY_ID[a.id].title}`, href: `/dissection?guide=${a.id}`, accuracy: null };
    }
    case "investigation":
    case "pathology-tour": {
      const kind = a.type === "investigation" ? "investigation_completed" : "pathology_tour_completed";
      const have = count(kind, a.ids);
      const next = a.ids.find((id) => !has(kind, id)) ?? a.ids[0];
      const word = a.type === "investigation" ? "investigation" : "condition tour";
      return {
        activity: a,
        done: have >= a.need,
        have: Math.min(have, a.need),
        need: a.need,
        criterion: `Finish ${a.need} ${word}${a.need > 1 ? "s" : ""} from: ${a.ids.map((id) => PROFILE_BY_ID[id].name).join(", ")}.`,
        label: a.type === "investigation" ? `Investigate ${a.need} conditions` : "Follow a condition tour",
        href: `/diseases?id=${next}&panel=${a.type === "investigation" ? "investigate" : "tour"}`,
        accuracy: null,
      };
    }
    case "check": {
      const answers = checkAnswers(a, events);
      const recent = answers.slice(-a.answers);
      const accuracy = recent.length ? recent.filter((e) => e.correct).length / recent.length : null;
      const done = recent.length >= a.answers && (accuracy ?? 0) >= a.accuracy;
      const scope = a.diseases ? "conditions" : a.systems ? a.systems.join(" and ") + " anatomy" : "any system";
      // One system: a HUMANX quiz on it. Several systems or conditions: the Challenge Arena's mixed questions.
      const href = a.systems?.length === 1 ? `/learning?revise=${encodeURIComponent(`system:${a.systems[0]}`)}` : "/arena";
      return {
        activity: a,
        done,
        have: Math.min(recent.length, a.answers),
        need: a.answers,
        criterion: `Answer at least ${a.answers} questions on ${scope}, with ${Math.round(a.accuracy * 100)}% of your latest ${a.answers} right.`,
        label: `Knowledge check: ${scope}`,
        href,
        accuracy,
      };
    }
  }
}

export interface PathProgress {
  path: LearningPath;
  stages: { stage: Stage; activities: ActivityProgress[]; done: boolean }[];
  /** Fraction of activities done (0–1). */
  fraction: number;
  done: boolean;
  /** The first stage not yet done. */
  current: number | null;
  started: boolean;
}

export function pathProgress(path: LearningPath, events: readonly LearningEvent[]): PathProgress {
  const stages = path.stages.map((stage) => {
    const activities = stage.activities.map((a) => activityProgress(a, events));
    return { stage, activities, done: activities.every((a) => a.done) };
  });
  const all = stages.flatMap((s) => s.activities);
  const parts = all.reduce((n, a) => n + a.have / a.need, 0);
  const current = stages.findIndex((s) => !s.done);
  return { path, stages, fraction: parts / all.length, done: current === -1, current: current === -1 ? null : current, started: parts > 0 };
}
