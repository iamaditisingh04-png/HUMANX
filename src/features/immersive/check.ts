import type { ArenaQuestion, Category } from "@/features/challenge-arena/types";
import { BANK } from "@/features/challenge-arena/bank/all";
import { answerText, pick } from "@/features/challenge-arena/engine";
import { baseName, membersOfBase } from "@/data/topics";

/**
 * A short check on one structure, from the Challenge Arena's question bank: where it is, what it
 * does, and what surrounds it. Each part takes the first kind of question the bank has for it.
 */
const kind = (c: Category) => (q: ArenaQuestion) => q.category === c && q.type !== "find";
const PARTS: ((q: ArenaQuestion) => boolean)[][] = [
  [(q) => q.type === "find" && q.category === "identification", (q) => q.type === "find", kind("location")],
  [kind("function"), kind("physiology")],
  [kind("relationships"), kind("terminology"), kind("clinical")],
];

/** Named for what the question really asks. */
export function labelOf(q: ArenaQuestion): string {
  if (q.type === "find") return "Find it on the body";
  switch (q.category) {
    case "location":
      return "Where it is";
    case "function":
    case "physiology":
      return "What it does";
    case "relationships":
      return "What surrounds it";
    case "terminology":
      return "Its name and terms";
    default:
      return "In practice";
  }
}

export interface CheckItem {
  label: string;
  q: ArenaQuestion;
}

export function checkFor(base: string, seed: string): CheckItem[] {
  const name = baseName(membersOfBase(base)[0]).toLowerCase();
  // The student chose the structure, so a question whose answer is its own name would test nothing.
  const tells = (q: ArenaQuestion) => q.type === "choice" && answerText(q).toLowerCase().includes(name);
  const pool = BANK.filter((q) => q.structure === base && (q.type === "choice" || q.type === "truefalse" || q.type === "find") && !tells(q));
  const out: CheckItem[] = [];
  PARTS.forEach((part, i) => {
    for (const fits of part) {
      const [q] = pick(pool.filter((x) => fits(x) && !out.some((o) => o.q.id === x.id || o.q.idea === x.idea)), 1, `${seed}-${i}`);
      if (!q) continue;
      out.push({ label: labelOf(q), q });
      return;
    }
  });
  return out;
}
