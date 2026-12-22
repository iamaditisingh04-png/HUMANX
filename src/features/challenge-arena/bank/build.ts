import type { SystemId } from "@/types/anatomy";
import type { TopicKey } from "@/data/topics";
import type { SourceLink } from "@/features/ai-tutor/types";
import type { ArenaQuestion, Category, Difficulty } from "../types";

const PAGE = "https://openstax.org/books/anatomy-and-physiology-2e/pages/";
/** A section of OpenStax Anatomy & Physiology 2e (CC BY 4.0). */
export const os = (title: string, slug: string): SourceLink => ({ label: `OpenStax A&P 2e, ${title}`, url: PAGE + slug });

export type Level = "b" | "i" | "a";
export const LEVEL: Record<Level, Difficulty> = { b: "beginner", i: "intermediate", a: "advanced" };

interface Extra {
  topic?: TopicKey;
  structure?: string;
  scene?: string;
}

/** Short builders, so the hand-written questions stay readable. Each set shares a system and a source. */
export function set(system: SystemId, source: SourceLink) {
  const base = (id: string, level: Level, category: Category, q: string, explain: string, x: Extra = {}) => ({
    id,
    category,
    system,
    difficulty: LEVEL[level],
    topic: x.topic ?? (x.structure ? (`organ:${x.structure}` as TopicKey) : (`system:${system}` as TopicKey)),
    structure: x.structure ?? null,
    q,
    ...(x.scene ? { scene: x.scene } : {}),
    explain,
    source,
    idea: id,
  });
  return {
    /** The right option comes first; the engine shuffles. */
    choice: (id: string, l: Level, c: Category, q: string, options: string[], explain: string, x?: Extra): ArenaQuestion => ({ ...base(id, l, c, q, explain, x), type: "choice", options }),
    tf: (id: string, l: Level, c: Category, q: string, answer: boolean, explain: string, x?: Extra): ArenaQuestion => ({ ...base(id, l, c, q, explain, x), type: "truefalse", answer }),
    order: (id: string, l: Level, c: Category, q: string, steps: string[], explain: string, x?: Extra): ArenaQuestion => ({ ...base(id, l, c, q, explain, x), type: "order", steps }),
    match: (id: string, l: Level, c: Category, q: string, pairs: [string, string][], explain: string, x?: Extra): ArenaQuestion => ({ ...base(id, l, c, q, explain, x), type: "match", pairs: pairs.map(([left, right]) => ({ left, right })) }),
    short: (id: string, l: Level, c: Category, q: string, accepted: string[], explain: string, x?: Extra): ArenaQuestion => ({ ...base(id, l, c, q, explain, x), type: "short", accepted }),
  };
}

/** Small seeded random source: the same seed always gives the same sequence. */
export type Rng = () => number;
export function seeded(text: string): Rng {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
