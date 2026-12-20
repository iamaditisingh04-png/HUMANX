import type { CheckQuestion } from "@/components/ui/QuestionCard";
import { DISEASE_PROFILES, DISEASE_SYSTEMS, getProfile, inSentence, type DiseaseProfile } from "@/data/diseaseProfiles";
import { PATHOLOGY } from "@/data/pathology";
import { ORGANS } from "@/data/organs";
import { SYSTEM_BY_ID } from "@/data/systems";

/**
 * Questions are assembled from the sourced condition data, so every answer and explanation is a
 * statement that already appears, with its references, on that condition's page.
 */
export type ChallengeKind = "organ" | "system" | "change" | "order" | "normal";

export const CHALLENGES: { kind: ChallengeKind; title: string; about: string }[] = [
  { kind: "organ", title: "Find the affected organ", about: "Click it on the 3D body" },
  { kind: "system", title: "Match condition to system", about: "Pick the body system" },
  { kind: "change", title: "Spot the structural change", about: "Choose what happens to the tissue" },
  { kind: "order", title: "Order the mechanism", about: "Arrange the stages" },
  { kind: "normal", title: "Healthy or changed?", about: "Read a drawing or a description" },
];

export type ChallengeQuestion =
  | { kind: Exclude<ChallengeKind, "order">; diseaseId: string; check: CheckQuestion; scene?: "healthy" | "affected" }
  | { kind: "order"; diseaseId: string; titles: string[]; shuffled: string[] };

function shuffle<T>(items: readonly T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function choice(q: string, right: string, wrong: string[], explain: string): CheckQuestion {
  const options = shuffle([right, ...wrong]);
  return { kind: "choice", q, options, answer: options.indexOf(right), explain };
}

const systemName = (d: DiseaseProfile) => SYSTEM_BY_ID[d.system].name;

/** Conditions whose changes cannot also be true of `d`: another system and no organ in common. */
const unrelated = (d: DiseaseProfile) => DISEASE_PROFILES.filter((o) => o.system !== d.system && !o.affected.some((a) => d.affected.some((b) => b.id === a.id)));

export function systemQuestion(d: DiseaseProfile): CheckQuestion {
  const others = shuffle(DISEASE_SYSTEMS.filter((s) => s !== d.system)).slice(0, 3);
  return choice(
    `Which body system is mainly involved in ${inSentence(d.name)}?`,
    systemName(d),
    others.map((s) => SYSTEM_BY_ID[s].name),
    PATHOLOGY[d.id].overview,
  );
}

export function organQuestion(d: DiseaseProfile, loadedIds: string[]): CheckQuestion | null {
  const primary = d.affected.filter((a) => a.role === "primary" && loadedIds.includes(a.id));
  if (!primary.length) return null;
  return {
    kind: "find",
    q: `Find a structure mainly affected by ${inSentence(d.name)}.`,
    target: primary.map((a) => a.id),
    explain: `${ORGANS[primary[0].id].name.replace(/^(Left|Right) | \((Left|Right)\)/, "")}: ${primary[0].note}`,
  };
}

export function changeQuestion(d: DiseaseProfile): CheckQuestion {
  return choice(
    `What changes in the body with ${inSentence(d.name)}?`,
    d.changes[0],
    shuffle(unrelated(d))
      .slice(0, 2)
      .map((o) => o.changes[0]),
    d.changes.slice(1).join(" "),
  );
}

export function normalQuestion(d: DiseaseProfile): CheckQuestion {
  return choice(
    `Which statement describes healthy anatomy, without ${inSentence(d.name)}?`,
    d.healthy,
    d.changes.slice(0, 2),
    "The other statements describe what changes in this condition.",
  );
}

/** Reading a simulation without labels: only for conditions that have one. */
export function pictureQuestion(d: DiseaseProfile, shown: "healthy" | "affected"): CheckQuestion {
  return {
    kind: "choice",
    q: "Names and numbers are hidden. Does the drawing show healthy or changed tissue?",
    options: ["Healthy", "Changed"],
    answer: shown === "healthy" ? 0 : 1,
    explain: shown === "healthy" ? d.healthy : d.changes[0],
  };
}

export function buildQuestion(kind: ChallengeKind, d: DiseaseProfile, loadedIds: string[]): ChallengeQuestion {
  const diseaseId = d.id;
  if (kind === "order") {
    const titles = PATHOLOGY[d.id].stages.map((s) => s.title);
    let shuffled = shuffle(titles);
    while (shuffled.join() === titles.join()) shuffled = shuffle(titles);
    return { kind, diseaseId, titles, shuffled };
  }
  if (kind === "normal" && PATHOLOGY[d.id].simulation) {
    const scene = Math.random() < 0.5 ? "healthy" : "affected";
    return { kind, diseaseId, check: pictureQuestion(d, scene), scene };
  }
  const check = kind === "organ" ? organQuestion(d, loadedIds) : kind === "system" ? systemQuestion(d) : kind === "change" ? changeQuestion(d) : normalQuestion(d);
  // No loaded structure to click (the model is missing): ask about the system instead.
  return check ? { kind, diseaseId, check } : { kind: "system", diseaseId, check: systemQuestion(d) };
}

/** Descriptions of IBD's two forms sit side by side, so its stages have no single order. */
const UNORDERED = new Set(["inflammatory_bowel_disease"]);

export function buildRound(kinds: ChallengeKind[], onlyId: string | null, loadedIds: string[]): ChallengeQuestion[] {
  const pool = shuffle(DISEASE_PROFILES);
  const only = getProfile(onlyId);
  return kinds.map((kind, i) => {
    const usable = kind === "order" ? pool.filter((d) => !UNORDERED.has(d.id)) : pool;
    if (only && kind === "order" && UNORDERED.has(only.id)) return buildQuestion("change", only, loadedIds);
    return buildQuestion(kind, only ?? usable[i % usable.length], loadedIds);
  });
}
