import type { Difficulty } from "./types";

/** XP for a right answer. A question pays in full the first time it is answered right, then a fifth. */
export const ANSWER_XP: Record<Difficulty, number> = { beginner: 10, intermediate: 15, advanced: 20 };
export const REPEAT_XP: Record<Difficulty, number> = { beginner: 2, intermediate: 3, advanced: 4 };
export const FINISH_XP = 10;
export const PERFECT_XP = 20;
export const DAILY_XP = 25;
/** Rounds shorter than this earn no finishing or perfect bonus. */
export const BONUS_MIN = 5;

/** Shown in the arena as "How XP works", so the rules and the code can't drift apart. */
export const XP_RULES = [
  `A right answer earns ${ANSWER_XP.beginner}, ${ANSWER_XP.intermediate} or ${ANSWER_XP.advanced} XP for a beginner, intermediate or advanced question.`,
  `A question you have already answered right earns ${REPEAT_XP.beginner}, ${REPEAT_XP.intermediate} or ${REPEAT_XP.advanced} XP instead.`,
  `Finishing a challenge with at least ${BONUS_MIN} answers, half of them right, earns ${FINISH_XP} XP. Getting every one right earns ${PERFECT_XP} more. Revision rounds earn no bonuses.`,
  `Finishing the Daily Challenge with at least half right earns ${DAILY_XP} XP, once a day.`,
  "Wrong answers cost nothing, and using up time never takes XP away.",
];

export const answerXp = (d: Difficulty, knownAlready: boolean) => (knownAlready ? REPEAT_XP : ANSWER_XP)[d];

/** Total XP needed to reach a level: 0, 100, 300, 600, 1000… Each level takes 100 more than the last. */
export const xpForLevel = (level: number) => (100 * (level - 1) * level) / 2;

export function levelFor(xp: number): { level: number; into: number; needed: number } {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  return { level, into: xp - xpForLevel(level), needed: xpForLevel(level + 1) - xpForLevel(level) };
}
