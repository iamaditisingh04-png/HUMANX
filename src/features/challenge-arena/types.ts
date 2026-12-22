import type { SystemId } from "@/types/anatomy";
import type { TopicKey } from "@/data/topics";
import type { SourceLink } from "@/features/ai-tutor/types";

export type Difficulty = "beginner" | "intermediate" | "advanced";
export type Category = "identification" | "function" | "location" | "relationships" | "terminology" | "physiology" | "pathology" | "clinical";

/**
 * One question in the bank. `id` never changes, because saved progress refers to it.
 * Options are stored with the right answer first; the engine shuffles them when asking.
 */
export type ArenaQuestion = {
  id: string;
  category: Category;
  system: SystemId;
  difficulty: Difficulty;
  /** What to study, ask about or open in 3D. */
  topic: TopicKey;
  /** Structure shown on the model once answered (without its side). Null when the model has none. */
  structure: string | null;
  q: string;
  /** Fictional teaching case, shown above the question. */
  scene?: string;
  explain: string;
  source: SourceLink;
  /** Two questions with the same idea never appear in one challenge. */
  idea: string;
} & (
  | { type: "choice"; options: string[] }
  | { type: "truefalse"; answer: boolean }
  | { type: "identify"; options: string[]; target: string[]; hide: string[]; frame: string[] }
  | { type: "find"; target: string[]; hide: string[]; frame: string[] }
  | { type: "match"; pairs: { left: string; right: string }[] }
  | { type: "order"; steps: string[] }
  | { type: "short"; accepted: string[] }
);
export type QuestionType = ArenaQuestion["type"];
export type Of<T extends QuestionType> = Extract<ArenaQuestion, { type: T }>;

export const TYPE_LABEL: Record<QuestionType, string> = {
  choice: "Multiple choice",
  truefalse: "True or false",
  identify: "Name the highlighted structure",
  find: "Find it on the model",
  match: "Match",
  order: "Put in order",
  short: "Short answer",
};

export const CATEGORIES: { key: Category; label: string; about: string }[] = [
  { key: "identification", label: "Identification", about: "Name or find structures on the 3D model" },
  { key: "function", label: "Organ and function", about: "What each structure does" },
  { key: "location", label: "Location", about: "Where structures sit" },
  { key: "relationships", label: "Relationships", about: "What lies beside, beneath or works with what" },
  { key: "terminology", label: "Terminology", about: "The words of anatomy" },
  { key: "physiology", label: "Physiology", about: "How the body works, step by step" },
  { key: "pathology", label: "Pathology", about: "What changes in disease" },
  { key: "clinical", label: "Clinical reasoning", about: "Fictional teaching cases" },
];
export const CATEGORY_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.label])) as Record<Category, string>;

export const DIFFICULTIES: { key: Difficulty; label: string; about: string }[] = [
  { key: "beginner", label: "Beginner", about: "Basic identification, simple functions and common terms" },
  { key: "intermediate", label: "Intermediate", about: "Position, relationships and how systems work together" },
  { key: "advanced", label: "Advanced", about: "Fine detail, mechanisms of disease and case reasoning" },
];
