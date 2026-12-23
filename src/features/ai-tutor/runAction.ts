"use client";

import { confirmAction } from "@/components/ui/confirm";
import { baseLower, baseOf } from "@/data/topics";
import { ORGANS } from "@/data/organs";
import { WORLDS } from "@/data/worlds";
import { stageAlpha, useLabStore as useDissectionStore } from "@/features/dissection/labStore";
import { useLearningStore } from "@/features/learning/learningStore";
import { useSimStore } from "@/features/living-human/simStore";
import { useLabStore as usePathologyStore } from "@/features/pathology-lab/labStore";
import { useGuideStore } from "@/features/tour-guide/guideStore";
import { modelOf, variantFor } from "@/lib/modelConfig";
import { isMeshVisible, useAnatomyStore } from "@/lib/store";
import { validateAction, type TutorAction } from "./actions";
import { clearTutorHighlight, setTutorHighlight } from "./tutorHighlight";
import { useTutorStore } from "./tutorStore";

/**
 * Carries out one action from the fixed list, and reports what actually happened. Rules:
 * - the action is checked again against the structures that really loaded;
 * - moving to another page, or anything that would end a tour or undo the student's view,
 *   is confirmed first;
 * - success is only reported after reading the result back from the application state.
 */
export interface Outcome {
  ok: boolean;
  /** Shown to the student. Null when they changed their mind. */
  text: string | null;
  /** Something is now highlighted and can be cleared. */
  highlight?: boolean;
}
export interface Env {
  path: string;
  push: (href: string) => void;
  /** True when HUMANX is acting on a typed request, rather than on a click on a labelled button. */
  fromText?: boolean;
}

const fail = (text: string): Outcome => ({ ok: false, text });
const done = (text: string): Outcome => ({ ok: true, text });
const cancelled: Outcome = { ok: false, text: null };

/** What the student would lose by leaving this page or starting something else. */
function unfinished(path: string): string | null {
  if (path === "/explorer" && useGuideStore.getState().active) return "Your guided tour will stop.";
  if (path === "/dissection" && useDissectionStore.getState().guide) return "Your guided dissection will stop.";
  if (path === "/diseases") {
    const { panel } = usePathologyStore.getState();
    if (panel !== "learn") return panel === "tour" ? "Your guided tour will stop." : panel === "challenge" ? "Your challenge round will end." : "Your investigation will start again next time.";
  }
  return null;
}

async function go(href: string, where: string, env: Env): Promise<Outcome> {
  const loss = unfinished(env.path);
  if (loss || env.fromText) {
    const ok = await confirmAction({ title: `Open ${where}?`, body: loss ?? "This leaves the page you are on. Your conversation stays open.", confirm: `Open ${where}`, cancel: "Stay here", tone: loss ? "danger" : "go" });
    if (!ok) return cancelled;
  }
  env.push(href);
  return done(`Opening ${where}.`);
}

/** On a phone the panel covers the model, so it steps aside to show the result. */
const clearView = (width = 640) => {
  if (window.innerWidth < width) useTutorStore.getState().setOpen(false);
};

/** Shows structures in the Body Explorer, making them visible first if the student had hidden them. */
function showInExplorer(ids: string[], mode: "select" | "focus" | "highlight"): Outcome {
  const s = useAnatomyStore.getState();
  const visible = () => {
    const now = useAnatomyStore.getState();
    return ids.every((id) => isMeshVisible(id, ORGANS[id]?.system, now));
  };
  if (useGuideStore.getState().active) useGuideStore.getState().setPlaying(false);
  let changed = "";
  if (!visible() || (s.layerMode === "skin" && !ids.includes("skin"))) {
    if (s.isolatedId && ids.some((id) => id !== s.isolatedId)) s.isolate(null);
    for (const id of ids) {
      const now = useAnatomyStore.getState();
      if (now.hiddenIds.has(id)) now.toggleHidden(id);
      if (now.hiddenSystems.has(ORGANS[id].system)) now.toggleSystem(ORGANS[id].system);
    }
    if (!visible() || useAnatomyStore.getState().layerMode === "skin") s.setLayerMode(ids.includes("skin") ? "translucent" : "dissected");
    changed = " I changed the view so it can be seen.";
  }
  if (!visible()) return fail("I could not make that structure visible.");
  if (mode === "highlight") {
    s.select(null);
    setTutorHighlight(ids);
    s.sendCamera({ type: "frame", organIds: ids, direction: [0.25, 0.08, 1] });
    if (useAnatomyStore.getState().highlightIds.join() !== ids.join()) return fail("The highlight was not applied.");
    return { ...done(`Highlighted: ${names(ids)}.${changed}`), highlight: true };
  }
  clearTutorHighlight();
  s.select(ids[0]);
  if (mode === "focus") s.sendCamera({ type: "focus", organId: ids[0] });
  if (useAnatomyStore.getState().selectedId !== ids[0]) return fail("The structure could not be selected.");
  return done(`${mode === "focus" ? "Showing" : "Selected"}: ${ORGANS[ids[0]].name}.${changed}`);
}
const names = (ids: string[]) => [...new Set(ids.map(baseOf))].map(baseLower).join(" and ");

export async function runAction(raw: TutorAction, env: Env): Promise<Outcome> {
  const a = validateAction(raw);
  if (!a) return fail("HUMANX does not support that action.");
  const s = useAnatomyStore.getState();

  switch (a.type) {
    case "selectOrgan":
    case "focusOrgan":
    case "highlightStructure": {
      const ids = a.type === "highlightStructure" ? a.organIds : [a.organId];
      const in3d = env.path === "/explorer" || env.path === "/diseases" || env.path === "/dissection";
      if (!in3d || (env.path !== "/explorer" && a.type === "highlightStructure"))
        return go(a.type === "highlightStructure" ? `/explorer?highlight=${ids.join(",")}` : `/explorer?focus=${ids[0]}`, "the Body Explorer", env);
      if (!s.loadedIds.length) return fail("The 3D model is still loading. Try again in a moment.");
      if (variantFor(ids, s.variant) !== s.variant) return go(a.type === "highlightStructure" ? `/explorer?highlight=${ids.join(",")}` : `/explorer?focus=${ids[0]}`, `the ${modelOf(variantFor(ids, s.variant))!.label.toLowerCase()} body`, env);
      const present = ids.filter((id) => s.loadedIds.includes(id));
      if (!present.length) return fail("That structure is not in the 3D model that loaded.");

      if (env.path === "/explorer") {
        clearView();
        return showInExplorer(present, a.type === "highlightStructure" ? "highlight" : a.type === "focusOrgan" ? "focus" : "select");
      }
      if (env.path === "/dissection") {
        const lab = useDissectionStore.getState();
        if (lab.guide && !lab.guide.paused) return fail("A guided dissection controls the view. Pause it first.");
        if (lab.panel === "check" && lab.staging) return fail("Finish the question on the model first.");
        if (stageAlpha(present[0], lab) === 0) return fail(`You have removed the ${baseLower(present[0])} in your dissection. Reveal it first.`);
      } else {
        const lab = usePathologyStore.getState();
        if (lab.panel === "challenge") return fail("Finish the challenge first, so it does not give an answer away.");
        if (lab.view !== "body") lab.setView("body");
      }
      clearView();
      s.select(present[0]);
      if (a.type === "focusOrgan") s.sendCamera({ type: "focus", organId: present[0] });
      return useAnatomyStore.getState().selectedId === present[0] ? done(`${a.type === "focusOrgan" ? "Showing" : "Selected"}: ${ORGANS[present[0]].name}.`) : fail("The structure could not be selected.");
    }

    case "startGuidedTour": {
      if (env.path !== "/explorer") return go(`/explorer?tour=${a.tourId}`, "the Body Explorer", env);
      if (!s.loadedIds.length) return fail("The 3D model is still loading. Try again in a moment.");
      const guide = useGuideStore.getState();
      const changedView = s.hiddenIds.size > 0 || s.hiddenSystems.size > 0 || !!s.isolatedId;
      if (guide.active || changedView) {
        const ok = await confirmAction({
          title: "Start this tour?",
          body: guide.active ? "The tour you are on will stop." : "Structures you hid or isolated will be shown again, so the tour can use the whole body.",
          confirm: "Start the tour",
          cancel: "Not now",
          tone: guide.active ? "danger" : "go",
        });
        if (!ok) return cancelled;
      }
      guide.exit();
      s.resetVisibility();
      useGuideStore.getState().start(a.tourId, tourLevel());
      clearView(1100);
      return useGuideStore.getState().active ? done("The tour has started in the 3D view.") : fail("The tour did not start.");
    }

    case "openDisease":
      if (env.path === "/diseases") {
        const loss = unfinished(env.path);
        if (loss && !(await confirmAction({ title: "Open this condition?", body: loss, confirm: "Open it", cancel: "Stay here" }))) return cancelled;
        usePathologyStore.getState().openCondition();
        usePathologyStore.getState().setPanel("learn");
        env.push(`/diseases?id=${a.diseaseId}`);
        clearView();
        return done("Opened in the Pathology Lab.");
      }
      return go(`/diseases?id=${a.diseaseId}`, "the Pathology Lab", env);

    case "openSimulation":
      if (env.path !== "/living") return go(`/living?sim=${a.simId}`, "the Living Human", env);
      useSimStore.getState().set({ sim: a.simId });
      clearView();
      return useSimStore.getState().sim === a.simId ? done("The simulation is running.") : fail("The simulation did not start.");

    case "openWorld": {
      const w = WORLDS.find((x) => x.id === a.worldId)!;
      return go(w.entry!.href, w.title, env);
    }

    case "startKnowledgeCheck":
      useTutorStore.getState().setQuiz(a.topic);
      if (env.path !== "/intelligence") useTutorStore.getState().setOpen(true);
      return done("Your knowledge check is ready.");
  }
}

export const tourLevel = () => (useLearningStore.getState().level === "beginner" ? "beginner" : "advanced");
