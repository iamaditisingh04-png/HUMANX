import type { SystemId } from "@/types/anatomy";
import { PROFILE_BY_ID } from "@/data/diseaseProfiles";
import { ORGANS } from "@/data/organs";
import { SYSTEM_BY_ID } from "@/data/systems";
import { inModel } from "@/lib/modelConfig";
import { openVariant } from "@/lib/openVariant";
import { SIM_BY_ID } from "@/features/living-human/content";
import type { SimId } from "@/features/living-human/simStore";

/**
 * One way to name anything a student can study: "organ:lung", "system:nervous",
 * "disease:asthma", "simulation:breathing". Paired structures share one organ topic.
 */
export type TopicKind = "organ" | "system" | "disease" | "simulation";
export type TopicKey = `${TopicKind}:${string}`;

export interface Topic {
  key: TopicKey;
  kind: TopicKind;
  id: string;
  title: string;
  system: SystemId;
}

export const baseOf = (organId: string) => organId.replace(/_(left|right)$/, "");

/** Model ids behind a base id: "lung" → lung_left, lung_right. */
export const membersOfBase = (base: string) => Object.keys(ORGANS).filter((id) => baseOf(id) === base);

const PAIRS: Record<string, string> = { lung: "Lungs", kidney: "Kidneys" };
/** Name without the side: "Lungs", "Femur", "Heart". */
export function baseName(organId: string): string {
  const base = baseOf(organId);
  const first = membersOfBase(base)[0];
  return PAIRS[base] ?? ORGANS[first]?.name.replace(/ \((Left|Right)\)$/, "") ?? base;
}
/** For the middle of a sentence. Muscle and bone names are ordinary words in English. */
export const baseLower = (organId: string) => baseName(organId).toLowerCase();

export const ORGAN_BASES = [...new Set(Object.keys(ORGANS).map(baseOf))];

export const organTopic = (organId: string): TopicKey => `organ:${baseOf(organId)}`;

const SIM_SYSTEM: Record<SimId, SystemId> = {
  heartbeat: "cardiovascular",
  circulation: "cardiovascular",
  breathing: "respiratory",
  neural: "nervous",
  muscle: "muscular",
};
export const simSystem = (id: SimId) => SIM_SYSTEM[id];

/** Null for anything that does not exist in HUMANX, so stored or received keys are always checked. */
export function getTopic(key: unknown): Topic | null {
  if (typeof key !== "string") return null;
  const at = key.indexOf(":");
  const kind = key.slice(0, at);
  const id = key.slice(at + 1);
  const make = (title: string, system: SystemId): Topic => ({ key: key as TopicKey, kind: kind as TopicKind, id, title, system });
  if (kind === "organ" && ORGAN_BASES.includes(id)) return make(baseName(id), ORGANS[membersOfBase(id)[0]].system);
  if (kind === "system" && Object.hasOwn(SYSTEM_BY_ID, id)) return make(`${SYSTEM_BY_ID[id as SystemId].name} system`, id as SystemId);
  if (kind === "disease" && Object.hasOwn(PROFILE_BY_ID, id)) return make(PROFILE_BY_ID[id].name, PROFILE_BY_ID[id].system);
  if (kind === "simulation" && Object.hasOwn(SIM_SYSTEM, id)) return make(SIM_BY_ID[id as SimId].title, SIM_SYSTEM[id as SimId]);
  return null;
}

export const ALL_TOPICS: Topic[] = [
  ...Object.keys(SYSTEM_BY_ID).map((id) => `system:${id}`),
  ...ORGAN_BASES.map((id) => `organ:${id}`),
  ...Object.keys(PROFILE_BY_ID).map((id) => `disease:${id}`),
  ...Object.keys(SIM_SYSTEM).map((id) => `simulation:${id}`),
].flatMap((k) => getTopic(k) ?? []);

/** Where a topic can be seen in 3D. Null when the model has nothing to show for it. */
export function topicHref(t: Topic): string | null {
  if (t.kind === "organ") return `/explorer?focus=${membersOfBase(t.id)[0]}`;
  if (t.kind === "disease") return `/diseases?id=${t.id}`;
  if (t.kind === "simulation") return `/living?sim=${t.id}`;
  const members = Object.values(ORGANS).filter((o) => o.system === t.id);
  const member = members.find((o) => inModel(openVariant.current, o.id)) ?? members[0];
  return member ? `/explorer?focus=${member.id}` : null;
}
