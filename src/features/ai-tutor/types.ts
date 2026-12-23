import type { AnatomyVariant, SystemId } from "@/types/anatomy";
import type { SimId } from "@/features/living-human/simStore";
import type { TopicKey } from "@/data/topics";
import type { Given } from "@/features/challenge-arena/engine";
import type { TutorAction } from "./actions";

export type TutorLevel = "beginner" | "intermediate" | "advanced";
export const LEVELS: { key: TutorLevel; label: string; about: string }[] = [
  { key: "beginner", label: "Beginner", about: "Plain words, analogies and small steps" },
  { key: "intermediate", label: "Intermediate", about: "College level, with the proper terms" },
  { key: "advanced", label: "Advanced", about: "Mechanisms and technical detail" },
];

/**
 * What the student is looking at. Only HUMANX ids leave the browser with a question:
 * never names, notes, progress or anything else about the student.
 */
export interface TutorContext {
  world: string | null;
  organId: string | null;
  systemId: SystemId | null;
  diseaseId: string | null;
  simId: SimId | null;
  tour: { id: string; step: number } | null;
  level: TutorLevel;
  /** Which body model is open. */
  variant?: AnatomyVariant;
  /** A Challenge Arena question the student has already answered, and what they answered. */
  challenge?: { id: string; given: Given } | null;
}

export interface SourceLink {
  label: string;
  url: string;
}

/** Same shape for the live AI backend and the built-in demonstration mode. */
export interface TutorAnswer {
  title: string;
  sections: { heading: string; points: string[] }[];
  /** Well-established points. In live mode only points that cite a supplied reference appear here. */
  established: string[];
  /** Simplifications, limits, and what is uncertain or needs a clinician. */
  uncertain: string[];
  sources: SourceLink[];
  /** Set when the question asked for personal diagnosis or treatment. */
  safetyNote?: string;
  /** Things HUMANX can do next. Always validated; never run without the rules in runAction.ts. */
  actions?: TutorAction[];
  /** What the answer is about, so follow-up questions, notes and quizzes can refer to it. */
  topic?: TopicKey;
}
