"use client";

import { usePathname } from "next/navigation";
import { useMemo } from "react";
import { getProfile, inSentence } from "@/data/diseaseProfiles";
import { getOrgan } from "@/data/organs";
import { SYSTEM_BY_ID } from "@/data/systems";
import { baseOf, getTopic, membersOfBase, type TopicKey } from "@/data/topics";
import { getQuestion } from "@/features/challenge-arena/bank/all";
import { SEQUENCE_BY_ID } from "@/features/dissection/content/sequences";
import { useLabStore as useDissectionStore } from "@/features/dissection/labStore";
import { useLearningStore } from "@/features/learning/learningStore";
import { SIM_BY_ID } from "@/features/living-human/content";
import { useSimStore, type SimId } from "@/features/living-human/simStore";
import { useGuideStore } from "@/features/tour-guide/guideStore";
import { TOURS } from "@/features/tour-guide/tourSteps";
import { worldOfRoute } from "@/data/worlds";
import { useAnatomyStore } from "@/lib/store";
import { useTutorStore } from "./tutorStore";
import type { TutorContext, TutorLevel } from "./types";

/** Worlds with their own 3D view, where the selected structure is what the student is looking at. */
const SCENE_WORLDS = new Set(["body-explorer", "living-human", "dissection-lab", "pathology-lab", "immersive"]);
export const hasScene = (world: string | null) => !!world && SCENE_WORLDS.has(world);

/** Points the context at one topic, so "this" in a question means that topic. */
function withTopic(ctx: TutorContext, key: TopicKey | null): TutorContext {
  const t = getTopic(key);
  if (t?.kind === "organ") ctx.organId = membersOfBase(t.id)[0];
  else if (t?.kind === "system") ctx.systemId = t.system;
  else if (t?.kind === "disease") ctx.diseaseId = t.id;
  else if (t?.kind === "simulation") ctx.simId = t.id as SimId;
  return ctx;
}

/** The view for an answered Challenge Arena question. */
export function challengeContext(challenge: TutorContext["challenge"], level: TutorLevel): TutorContext {
  const ctx: TutorContext = { world: "challenge-arena", organId: null, systemId: null, diseaseId: null, simId: null, tour: null, level };
  const q = getQuestion(challenge?.id);
  return q && challenge ? withTopic({ ...ctx, challenge }, q.topic) : ctx;
}

/** Reads what the student is looking at right now, from the stores the worlds already use. */
export function useTutorContext(): TutorContext {
  const world = worldOfRoute(usePathname())?.id ?? null;
  const selectedId = useAnatomyStore((s) => s.selectedId);
  const variant = useAnatomyStore((s) => s.variant);
  const diseaseId = useTutorStore((s) => s.diseaseId);
  const focus = useTutorStore((s) => s.focus);
  const pageTopic = useTutorStore((s) => s.pageTopic);
  const challenge = useTutorStore((s) => s.challenge);
  const level = useLearningStore((s) => s.level);
  const sim = useSimStore((s) => s.sim);
  const touring = useGuideStore((s) => s.active);
  const tourId = useGuideStore((s) => s.tourId);
  const step = useGuideStore((s) => s.step);
  const guide = useDissectionStore((s) => s.guide);

  return useMemo(() => {
    const ctx: TutorContext = { world, organId: null, systemId: null, diseaseId: null, simId: null, tour: null, level, variant };
    if (world === "intelligence") {
      // No 3D view here: the subject is the one picked by hand, else the last structure selected.
      if (!getTopic(focus)) ctx.organId = selectedId;
      return withTopic(ctx, focus);
    }
    // Clicking the model is how a question is answered there, so a selection must not be named.
    if (world === "challenge-arena") return { ...challengeContext(challenge, level), variant };
    // Pages without a 3D view (Research Lab, courses, My learning): only what the page itself says it is
    // about. A structure selected earlier in another world is not what the student is looking at now.
    if (!hasScene(world)) return withTopic(ctx, pageTopic);
    ctx.organId = world === "living-human" ? null : selectedId;
    if (world === "pathology-lab") ctx.diseaseId = diseaseId;
    if (world === "living-human") ctx.simId = sim;
    if ((world === "body-explorer" || world === "immersive") && touring) {
      ctx.tour = { id: tourId, step };
      ctx.organId ??= TOURS[tourId].steps[step]?.focus[0] ?? null;
    }
    if (world === "dissection-lab" && guide) {
      ctx.tour = { id: `dissection:${guide.id}`, step: guide.step };
      ctx.organId ??= SEQUENCE_BY_ID[guide.id]?.steps[guide.step]?.highlight[0] ?? null;
    }
    return ctx;
  }, [world, selectedId, variant, diseaseId, focus, pageTopic, challenge, level, sim, touring, tourId, step, guide]);
}

export function contextTopic(c: TutorContext): TopicKey | null {
  const key = c.diseaseId ? `disease:${c.diseaseId}` : c.organId ? `organ:${baseOf(c.organId)}` : c.simId ? `simulation:${c.simId}` : c.systemId ? `system:${c.systemId}` : null;
  return getTopic(key)?.key ?? null;
}

/** "Heart", "Asthma · Left Lung", "Simulation: Breathing". Null when there is nothing in view. */
export function contextLabel(c: TutorContext): string | null {
  const parts = [c.challenge && "Your last challenge question", getProfile(c.diseaseId)?.name, getOrgan(c.organId)?.name, c.simId && `Simulation: ${SIM_BY_ID[c.simId].title}`, c.systemId && `${SYSTEM_BY_ID[c.systemId].name} system`].filter(Boolean);
  return parts.join(" · ") || null;
}

/** For the question box: "Ask about the heart". */
export function contextPrompt(c: TutorContext): string {
  const t = getTopic(contextTopic(c));
  if (!t) return "Ask about the body";
  return t.kind === "disease" ? `Ask about ${inSentence(t.title)}` : t.kind === "simulation" ? `Ask about the ${t.title.toLowerCase()} simulation` : `Ask about the ${t.title.toLowerCase()}`;
}
