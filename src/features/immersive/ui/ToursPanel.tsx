"use client";

import { Play } from "lucide-react";
import { SYSTEM_BY_ID } from "@/data/systems";
import { useGuideStore } from "@/features/tour-guide/guideStore";
import { TOURS, type TourId } from "@/features/tour-guide/tourSteps";
import { useAnatomyStore } from "@/lib/store";
import { useImmersiveStore } from "../immersiveStore";
import { Panel } from "./Panel";

const ORDER: TourId[] = ["inside", "full", "cardiovascular", "respiratory", "digestive", "urinary", "nervous", "skeletal", "muscular"];
const ABOUT: Partial<Record<TourId, string>> = {
  inside: "Fly through the ribs, between the lungs and around the organs, then out through the back.",
  full: "Every system once, from the skin inwards.",
};

/** Guided spatial tours: the camera travels between stops, each explained, with a check at the end. */
export function ToursPanel({ sheet }: { sheet: boolean }) {
  const begin = (id: TourId) => {
    useImmersiveStore.getState().set({ tool: null, alone: false });
    const s = useAnatomyStore.getState();
    s.resetVisibility();
    s.select(null);
    useGuideStore.getState().start(id);
  };
  return (
    <Panel title="Guided spatial tours" sheet={sheet}>
      <ul className="flex flex-col gap-1.5">
        {ORDER.map((id) => {
          const t = TOURS[id];
          return (
            <li key={id}>
              <button type="button" onClick={() => begin(id)} className="group flex w-full items-start gap-3 rounded-control border border-line px-3 py-2.5 text-left transition-colors hover:border-accent/50">
                <Play size={14} className="mt-0.5 shrink-0 text-accent" />
                <span className="flex-1">
                  <span className="block text-[13.5px] text-slate-100">{t.title}</span>
                  <span className="block text-[12px] leading-snug text-slate-400">
                    {ABOUT[id] ?? SYSTEM_BY_ID[id as keyof typeof SYSTEM_BY_ID]?.summary ?? ""}
                  </span>
                </span>
                <span className="shrink-0 font-mono text-[11px] text-slate-500">{t.steps.length} stops</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-[12px] leading-snug text-slate-500">Tours pause when you select something yourself. Space pauses and resumes, and the arrows move between stops.</p>
    </Panel>
  );
}
