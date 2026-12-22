import { WORLDS } from "@/data/worlds";
import { ORGANS } from "@/data/organs";
import { getProfile } from "@/data/diseaseProfiles";
import { baseLower, baseOf, getTopic, membersOfBase, type TopicKey } from "@/data/topics";
import { SIM_BY_ID } from "@/features/living-human/content";
import type { SimId } from "@/features/living-human/simStore";
import { TOURS, type TourId } from "@/features/tour-guide/tourSteps";

/**
 * The complete list of things the tutor may ask HUMANX to do. An answer can only name one of
 * these with ids that exist; anything else is dropped. Running them is a separate step
 * (runAction.ts) that checks the real application state first.
 */
export type TutorAction =
  | { type: "selectOrgan"; organId: string }
  | { type: "focusOrgan"; organId: string }
  | { type: "highlightStructure"; organIds: string[] }
  | { type: "openWorld"; worldId: string }
  | { type: "startGuidedTour"; tourId: TourId }
  | { type: "openDisease"; diseaseId: string }
  | { type: "openSimulation"; simId: SimId }
  | { type: "startKnowledgeCheck"; topic: TopicKey };

export const ACTION_TYPES = ["selectOrgan", "focusOrgan", "highlightStructure", "openWorld", "startGuidedTour", "openDisease", "openSimulation", "startKnowledgeCheck"] as const;

const own = (o: object, k: unknown): k is string => typeof k === "string" && Object.hasOwn(o, k);

/** Accepts "lung" as well as "lung_left"; null when no such structure exists in HUMANX. */
function organ(id: unknown): string | null {
  if (own(ORGANS, id)) return id;
  return typeof id === "string" ? (membersOfBase(id)[0] ?? null) : null;
}

/** Checks one action of unknown origin. `loadedIds` (when known) must contain the structures it names. */
export function validateAction(raw: unknown, loadedIds?: readonly string[]): TutorAction | null {
  if (!raw || typeof raw !== "object") return null;
  const a = raw as Record<string, unknown>;
  const present = (id: string) => !loadedIds?.length || loadedIds.includes(id);
  switch (a.type) {
    case "selectOrgan":
    case "focusOrgan": {
      const organId = organ(a.organId);
      return organId && present(organId) ? { type: a.type, organId } : null;
    }
    case "highlightStructure": {
      if (!Array.isArray(a.organIds)) return null;
      const ids = a.organIds
        .slice(0, 8)
        .flatMap((id) => (own(ORGANS, id) ? [id] : typeof id === "string" ? membersOfBase(id) : []))
        .filter(present);
      return ids.length ? { type: a.type, organIds: [...new Set(ids)] } : null;
    }
    case "openWorld":
      return WORLDS.some((w) => w.id === a.worldId && w.entry) ? { type: a.type, worldId: a.worldId as string } : null;
    case "startGuidedTour":
      return own(TOURS, a.tourId) ? { type: a.type, tourId: a.tourId as TourId } : null;
    case "openDisease":
      return typeof a.diseaseId === "string" && getProfile(a.diseaseId) ? { type: a.type, diseaseId: a.diseaseId } : null;
    case "openSimulation":
      return own(SIM_BY_ID, a.simId) ? { type: a.type, simId: a.simId as SimId } : null;
    case "startKnowledgeCheck": {
      const t = getTopic(a.topic);
      return t ? { type: a.type, topic: t.key } : null;
    }
    default:
      return null;
  }
}

const ARG: Record<TutorAction["type"], string> = {
  selectOrgan: "organId",
  focusOrgan: "organId",
  highlightStructure: "organIds",
  openWorld: "worldId",
  startGuidedTour: "tourId",
  openDisease: "diseaseId",
  openSimulation: "simId",
  startKnowledgeCheck: "topic",
};

/** Reads "focusOrgan=heart; highlightStructure=heart,aorta". Unknown names and ids are dropped. */
export function parseActionLine(line: string): TutorAction[] {
  const out: TutorAction[] = [];
  for (const part of line.slice(0, 400).split(";")) {
    const m = /^\s*([A-Za-z]+)\s*=\s*([\w:,\s-]+?)\s*$/.exec(part);
    if (!m || !own(ARG, m[1])) continue;
    const key = ARG[m[1] as TutorAction["type"]];
    const value = m[1] === "highlightStructure" ? m[2].split(",").map((s) => s.trim()) : m[2];
    const a = validateAction({ type: m[1], [key]: value });
    if (a) out.push(a);
  }
  return mergeActions(out);
}

const same = (a: TutorAction, b: TutorAction) => JSON.stringify(a) === JSON.stringify(b);
export const mergeActions = (...lists: TutorAction[][]) => lists.flat().filter((a, i, all) => all.findIndex((b) => same(a, b)) === i).slice(0, 3);

/** What the button says. It names the result, and where it happens. */
export function actionLabel(a: TutorAction): string {
  switch (a.type) {
    case "selectOrgan":
      return `Select the ${baseLower(a.organId)}`;
    case "focusOrgan":
      return `Show the ${baseLower(a.organId)} in 3D`;
    case "highlightStructure":
      return `Highlight the ${[...new Set(a.organIds.map(baseOf))].map(baseLower).join(" and the ")}`;
    case "openWorld":
      return `Open ${WORLDS.find((w) => w.id === a.worldId)!.title}`;
    case "startGuidedTour":
      return `Start the tour: ${TOURS[a.tourId].title}`;
    case "openDisease":
      return `Open ${getProfile(a.diseaseId)!.name} in the Pathology Lab`;
    case "openSimulation":
      return `Run the simulation: ${SIM_BY_ID[a.simId].title}`;
    case "startKnowledgeCheck":
      return `Quiz me: ${getTopic(a.topic)!.title}`;
  }
}

/** The student told HUMANX to do something, rather than asking about it. */
export const isCommand = (q: string) =>
  /^\s*(please\s+|can you\s+|could you\s+)?(show me (?!how)|show the|focus|highlight|find the|select|zoom|take me|open|start|run the|guide me|walk me|quiz me|test me|teach me)/i.test(q) || /\btour of\b/i.test(q);
