import type { SystemId } from "@/types/anatomy";
import { DISEASE_PROFILES, getProfile, type DiseaseProfile } from "@/data/diseaseProfiles";
import { FACTS, LINKS, type Link } from "@/data/facts";
import { ORGANS } from "@/data/organs";
import { SYSTEMS } from "@/data/systems";
import { baseName, baseOf, getTopic, membersOfBase, ORGAN_BASES, simSystem, type TopicKey } from "@/data/topics";
import type { SimId } from "@/features/living-human/simStore";
import { TOURS, type TourId } from "@/features/tour-guide/tourSteps";
import { isCommand, mergeActions, type TutorAction } from "./actions";
import type { TutorContext } from "./types";

/**
 * Works out what a question is about from its words and the student's current view.
 * Simple word matching, shared by the server (to choose reference material), by the
 * demonstration mode (to answer) and by the interface (to suggest actions).
 */
export interface Understood {
  /** Structures named in the question, without their side. */
  organs: string[];
  /** The structure in question: named, or taken from the current view. */
  organ: string | null;
  /** "left" or "right", when the question names one side of a pair. */
  side: "left" | "right" | null;
  disease: DiseaseProfile | null;
  system: SystemId | null;
  sim: SimId | null;
  link: Link | null;
  personal: boolean;
  wantsTour: boolean;
  wantsQuiz: boolean;
  command: boolean;
  topic: TopicKey | null;
}

const PERSONAL =
  /\b(do i have|i have (a|an|been|(\w+ ){0,3}(pains?|aches?|fever|cramps?|swelling|bleeding))|wrong with me|i('| a)m (having|feeling|sick)|my (symptoms?|pain|doctor|medications?|tests?|results?|scan|child|mother|father|chest|head|stomach|back)|should i (take|stop|see|go)|diagnose me|what (medicine|drug|dose) should|am i (sick|ill|dying)|treat my|cure my)\b/i;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const plain = (s: string) => s.toLowerCase().replace(/[’']/g, "");

const ORGAN_WORDS = ORGAN_BASES.flatMap((base) =>
  [baseName(base), base.replace(/_/g, " "), ...(FACTS[base]?.also ?? [])].map((w) => ({ base, word: plain(w).replace(/ gland$| & /, (m) => (m === " & " ? " and " : "")) })),
).sort((a, b) => b.word.length - a.word.length);

const SYSTEM_WORDS: [SystemId, RegExp][] = [
  ["cardiovascular", /\b(cardiovascular|circulatory|circulation system)\b/i],
  ["respiratory", /\brespiratory\b/i],
  ["nervous", /\bnervous\b/i],
  ["digestive", /\b(digestive|digestion|gastrointestinal)\b/i],
  ["urinary", /\b(urinary|renal|excretory)\b/i],
  ["skeletal", /\b(skeletal system|skeleton|bones)\b/i],
  ["muscular", /\bmuscular\b/i],
  ["endocrine", /\b(endocrine|hormonal)\b/i],
  ["lymphatic", /\b(lymphatic|immune)\b/i],
  ["integumentary", /\bintegumentary\b/i],
  ["reproductive", /\breproductive\b/i],
];

const SIM_WORDS: [SimId, RegExp][] = [
  ["neural", /\b(neurons?|nerve (cells?|signals?|impulses?)|synap\w+|action potentials?|reflex(es)?|neurotransmitters?)\b/i],
  ["muscle", /\bmuscles? (contract|work|shorten|fib)|\b(muscle contraction|sarcomeres?|actin|myosin)\b/i],
  ["breathing", /\b(breath\w*|inhal\w*|exhal\w*|ventilation|gas exchange|alveoli|diaphragm)\b/i],
  ["circulation", /\b(circulat\w+|blood (flow|travel|move)\w*|pulmonary circuit|systemic circuit)\b/i],
  ["heartbeat", /\b(heart ?beats?|cardiac cycle|systole|diastole|pacemaker)\b|heart (pump|beat|work)/i],
];

export function systemsIn(q: string): SystemId[] {
  return SYSTEM_WORDS.filter(([, re]) => re.test(q)).map(([id]) => id);
}

export function organsIn(q: string): string[] {
  let t = ` ${plain(q).replace(/on the other hand/g, "")} `;
  const found: { base: string; at: number }[] = [];
  for (const { base, word } of ORGAN_WORDS) {
    const m = new RegExp(`\\b${escape(word)}(s|es)?\\b`).exec(t);
    if (!m) continue;
    if (!found.some((f) => f.base === base)) found.push({ base, at: m.index });
    t = t.slice(0, m.index) + " ".repeat(m[0].length) + t.slice(m.index + m[0].length); // "small intestine" must not also match "intestine"
  }
  return found.sort((a, b) => a.at - b.at).map((f) => f.base);
}

function diseaseIn(q: string): DiseaseProfile | null {
  const t = plain(q);
  let best: { d: DiseaseProfile; len: number } | null = null;
  for (const d of DISEASE_PROFILES)
    for (const name of [d.name, ...d.aliases]) {
      const n = plain(name);
      // Abbreviations such as "MS" only count in capitals, so "ms" in other words is left alone.
      const hit = /^[A-Z]{2,5}$/.test(name) ? new RegExp(`\\b${name}\\b`).test(q) : new RegExp(`\\b${escape(n)}\\b`).test(t);
      if (hit && (!best || n.length > best.len)) best = { d, len: n.length };
    }
  return best?.d ?? null;
}

const RELATION = /\b(relat\w*|connect\w*|between|interact\w*|together|work with|link\w*|versus|vs)\b/i;
const POINTS_AT_VIEW = /\b(this|it|its|that|these|they|the (disease|condition|organ|structure|tissue))\b/i;

function linkFor(q: string, organs: string[], systems: SystemId[], focus: string | null): Link | null {
  const byWords = LINKS.find((l) => l.words?.test(q) && (organs.some((o) => l.organs.includes(o)) || systems.some((s) => l.systems.includes(s)) || (focus && l.organs[0] === focus)));
  if (byWords) return byWords;
  if (!RELATION.test(q)) return null;
  const both = [...new Set([...systems, ...organs.map((o) => ORGANS[o]?.system ?? ORGANS[`${o}_left`]?.system)])];
  if (organs.length >= 2) return LINKS.find((l) => organs.slice(0, 2).every((o) => l.organs.includes(o)) && l.systems.every((s) => both.includes(s))) ?? null;
  if (both.length >= 2) return LINKS.find((l) => l.systems.every((s) => both.includes(s))) ?? null;
  return null;
}

export function understand(question: string, ctx: TutorContext): Understood {
  const q = question.trim();
  const organs = organsIn(q);
  const systems = systemsIn(q);
  const named = diseaseIn(q);
  const simNamed = SIM_WORDS.find(([, re]) => re.test(q))?.[0] ?? null;
  const viewOrgan = ctx.organId ? baseOf(ctx.organId) : null;
  const pointing = POINTS_AT_VIEW.test(q);
  const nothingNamed = !organs.length && !systems.length && !simNamed && !named;

  // The open condition stays the subject unless the question clearly moves to something else.
  const current = getProfile(ctx.diseaseId);
  const disease = named ?? (current && (pointing || nothingNamed || /\b(affect|damage|change|symptom|caus)\w*/i.test(q)) ? current : null);
  const link = named ? null : linkFor(q, organs, systems, viewOrgan);
  const organ = organs[0] ?? (simNamed && !pointing ? null : systems.length ? null : viewOrgan);
  const system = systems[0] ?? (organ || simNamed || disease ? null : ctx.systemId);
  const sim = simNamed ?? (nothingNamed && !organ && !disease && !system ? ctx.simId : null);

  const topic = getTopic(
    disease
      ? `disease:${disease.id}`
      : systems[0] && !organs.length
        ? `system:${systems[0]}`
        : sim && (!organs.length || simNamed)
          ? `simulation:${sim}`
          : organ
            ? `organ:${organ}`
            : system
              ? `system:${system}`
              : null,
  );
  return {
    organs,
    organ,
    side: /\bleft\b/i.test(q) ? "left" : /\bright\b/i.test(q) ? "right" : null,
    disease,
    system,
    sim,
    link,
    personal: PERSONAL.test(q),
    wantsTour: /\b(tour|take me|walk me|guide me|teach me)\b/i.test(q) || (/^\s*(please )?(explain|show me how)\b/i.test(q) && (systems.length > 0 || organs.length > 0) && !RELATION.test(q) && !disease),
    wantsQuiz: /\b(quiz|test) me\b|\bknowledge check\b|\bmake (me )?a quiz\b/i.test(q),
    command: isCommand(q),
    topic: topic?.key ?? null,
  };
}

/** The guided tour that covers a subject, if HUMANX has one. */
export function tourFor(u: Pick<Understood, "organ" | "system" | "sim" | "topic">): TourId | null {
  const system = getTopic(u.topic)?.system ?? u.system ?? (u.sim ? simSystem(u.sim) : null);
  return system && Object.hasOwn(TOURS, system) ? (system as TourId) : null;
}

/** Up to three useful next steps for a question, from what really exists. */
export function suggestActions(u: Understood, ctx: TutorContext): TutorAction[] {
  if (u.personal) return [];
  const out: TutorAction[] = [];
  const tour = tourFor(u);
  if (u.wantsQuiz && u.topic) out.push({ type: "startKnowledgeCheck", topic: u.topic });
  if (u.wantsTour && tour && !u.disease) out.push({ type: "startGuidedTour", tourId: tour });
  if (u.disease && u.disease.id !== ctx.diseaseId) out.push({ type: "openDisease", diseaseId: u.disease.id });
  if (u.link && !u.sim) {
    const ids = (u.organs.length >= 2 ? u.organs.slice(0, 2) : u.link.organs.slice(0, 2)).filter((b) => b !== "spinal_cord");
    out.push({ type: "highlightStructure", organIds: Object.keys(ORGANS).filter((id) => ids.includes(baseOf(id))) });
  } else if (u.organ && u.organ !== "spinal_cord" && (u.topic?.startsWith("organ:") || u.organs.length)) {
    const ids = membersOfBase(u.organ);
    const one = ids.length === 1 ? ids[0] : (ids.find((id) => u.side && id.endsWith(u.side)) ?? (ctx.organId && ids.includes(ctx.organId) && !u.organs.length ? ctx.organId : null));
    out.push(one ? { type: "focusOrgan", organId: one } : { type: "highlightStructure", organIds: ids }); // a pair is shown as a pair
  }
  if (u.sim && u.sim !== ctx.simId && !u.disease) out.push({ type: "openSimulation", simId: u.sim });
  if (!u.wantsTour && tour && !u.disease && u.topic?.startsWith("system:")) out.push({ type: "startGuidedTour", tourId: tour });
  if (u.topic && u.topic !== "system:reproductive") out.push({ type: "startKnowledgeCheck", topic: u.topic });
  return mergeActions(out);
}
