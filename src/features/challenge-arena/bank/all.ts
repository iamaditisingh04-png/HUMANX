import type { ArenaQuestion } from "../types";
import { CLINICAL } from "./clinical";
import { CURATED_GLANDS } from "./curatedGlands";
import { CURATED_SYSTEMS } from "./curatedSystems";
import { FROM_CONTENT } from "./fromContent";

/** Every question in the Challenge Arena. Fixed: the same list for everyone, on every visit. */
export const BANK: readonly ArenaQuestion[] = [...CURATED_SYSTEMS, ...CURATED_GLANDS, ...CLINICAL, ...FROM_CONTENT];
const QUESTION: Readonly<Record<string, ArenaQuestion>> = Object.fromEntries(BANK.map((q) => [q.id, q]));
export const getQuestion = (id: unknown): ArenaQuestion | null => (typeof id === "string" && Object.hasOwn(QUESTION, id) ? QUESTION[id] : null);
