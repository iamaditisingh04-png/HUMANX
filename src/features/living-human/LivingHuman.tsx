"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ArrowUpRight, X } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { MaskReveal } from "@/components/ui/motion/MaskReveal";
import { ModelStatusOverlay } from "@/features/body-explorer/ModelStatusOverlay";
import { FloatingLabels } from "@/features/body-explorer/FloatingLabels";
import { getOrgan } from "@/data/organs";
import { SYSTEM_BY_ID } from "@/data/systems";
import { useAnatomyStore } from "@/lib/store";
import { ease } from "@/lib/motion";
import { MUSCLES, PATHWAYS, SIM_BY_ID, CIRCULATION_STEPS } from "./content";
import { useSimStore, type SimId } from "./simStore";
import { labelElements, useSimLabels, type SimLabel } from "./scene/labels";
import { ControlDock, SimSelector, SubControls } from "./ui/Controls";
import { BreathReadout, CirculationLegend, HeartReadout, MuscleReadout, NeuralReadout } from "./ui/Readouts";
import { ModelCredit } from "@/components/anatomy/ModelCredit";
import { LearningPanel } from "./ui/LearningPanel";

// The shared anatomy viewport, plus the simulation layers. Client-only (WebGL).
const LivingCanvas = dynamic(() => import("./scene/LivingCanvas"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center">
      <div className="flex w-56 flex-col items-center gap-3 font-mono text-[10.5px] uppercase tracking-[0.16em] text-slate-500">
        Initialising simulation
        <div className="hx-skeleton h-px w-full" />
      </div>
    </div>
  ),
});

const SIM_IDS: SimId[] = ["heartbeat", "circulation", "breathing", "neural", "muscle"];

/**
 * Keeps the anatomy viewer in step with the simulation: skin removed, the structures
 * involved highlighted (others ghosted), and the camera framing them. Restores on leave.
 */
function useSimulationStaging() {
  const sim = useSimStore((s) => s.sim);
  const pathway = useSimStore((s) => s.pathway);
  const muscle = useSimStore((s) => s.muscle);
  const followStep = useSimStore((s) => s.followStep);
  const loadedIds = useAnatomyStore((s) => s.loadedIds);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("sim") as SimId | null;
    if (q && SIM_IDS.includes(q)) useSimStore.getState().set({ sim: q });
    const a = useAnatomyStore.getState();
    a.select(null);
    a.hover(null);
    a.isolate(null);
    a.resetVisibility();
    a.setLayerMode("dissected");
    return () => {
      const s = useAnatomyStore.getState();
      s.setHighlight([]);
      s.resetVisibility();
      s.select(null);
      s.setLayerMode("translucent");
      useSimStore.getState().set({ followStep: null });
    };
  }, []);

  useEffect(() => {
    if (!loadedIds.length) return;
    const has = (ids: string[]) => ids.filter((id) => loadedIds.includes(id));
    const c = SIM_BY_ID[sim];
    let highlight = c.highlight;
    let frame: string[] = c.frame.organIds;
    let direction = c.frame.direction;
    let zoom = c.frame.zoom;
    if (sim === "neural") {
      const p = PATHWAYS.find((x) => x.id === pathway)!;
      highlight = p.highlight;
      frame = p.frame;
    } else if (sim === "muscle") {
      highlight = MUSCLES[muscle].highlight;
      frame = MUSCLES[muscle].frame;
      direction = [0.6, 0.1, 1];
      zoom = 1.25;
    } else if (sim === "circulation" && followStep !== null) {
      frame = CIRCULATION_STEPS[followStep].frame;
      direction = [0, 0.05, 1];
      zoom = 1;
    }
    const s = useAnatomyStore.getState();
    s.resetVisibility();
    // The breasts lie in front of the heart and lungs, so they step aside in these simulations.
    for (const id of has([...(c.hide ?? []), "breast_left", "breast_right"])) s.toggleHidden(id);
    s.setHighlight(has(highlight));
    const ids = has(frame);
    // On wide screens the controls strip covers the lower part of the view: lift the subject above it.
    const lift = window.matchMedia("(min-width: 1024px)").matches ? 0.12 : 0;
    if (ids.length) s.sendCamera({ type: "frame", organIds: ids, direction, zoom, lift });
  }, [sim, pathway, muscle, followStep, loadedIds]);
}

/** Labels for the active simulation, pinned to the model by the canvas tracker. */
function SimLabelsOverlay() {
  const labels = useSimLabels((s) => s.labels);
  const show = useAnatomyStore((s) => s.showLabels);
  if (!show) return null;
  const tone: Record<NonNullable<SimLabel["tone"]>, string> = {
    oxy: "bg-[#d2544c]",
    deoxy: "bg-[#5f74d4]",
    neural: "bg-[#97e3f0]",
    muscle: "bg-[#e0b46c]",
    neutral: "bg-slate-300",
    schematic: "bg-amber-200",
  };
  return (
    <ul className="pointer-events-none absolute inset-0 overflow-hidden" aria-label="Labels on the model">
      {labels.map((l) => (
        <li
          key={l.id}
          ref={(el) => {
            if (!el) return;
            labelElements.set(l.id, el);
            return () => {
              if (labelElements.get(l.id) === el) labelElements.delete(l.id);
            };
          }}
          className="absolute left-0 top-0 opacity-0 transition-opacity duration-300 will-change-transform"
        >
          <span className="absolute -left-[3px] -top-[3px] h-1.5 w-1.5 rounded-full ring-2 ring-black/40">
            <span className={`block h-full w-full rounded-full ${tone[l.tone ?? "neutral"]}`} />
          </span>
          {/* Leader line from the anchor to the text, so labels on small structures don't stack. */}
          <svg className="absolute left-0 top-0 overflow-visible" width="1" height="1" aria-hidden>
            <line x1="0" y1="0" x2={l.dx ?? 10} y2={l.dy ?? 0} stroke="rgba(203,213,225,0.45)" strokeWidth="1" />
          </svg>
          <span
            data-label-text
            data-dx={l.dx ?? 10}
            className="absolute whitespace-nowrap rounded-xs bg-ink-950/70 px-1.5 py-0.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-slate-200 backdrop-blur-sm"
            style={{
              left: l.dx ?? 10,
              top: l.dy ?? 0,
              transform: `translate(${(l.dx ?? 10) < 0 ? "-100%" : "0"}, -50%)`,
            }}
          >
            {l.text}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The structure clicked on the model, with a way into the Body Explorer. */
function SelectedCard() {
  const id = useAnatomyStore((s) => s.selectedId);
  const organ = getOrgan(id);
  return (
    <AnimatePresence>
      {organ && (
        <motion.div
          key={organ.id}
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.3, ease: ease.out }}
          className="pointer-events-auto absolute right-4 top-4 w-64 rounded-card border border-line bg-ink-900/85 p-3 backdrop-blur-md"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em]" style={{ color: SYSTEM_BY_ID[organ.system]?.color }}>
                {SYSTEM_BY_ID[organ.system]?.name}
              </p>
              <p className="text-[14px] text-slate-50">{organ.name}</p>
            </div>
            <button type="button" aria-label="Clear selection" onClick={() => useAnatomyStore.getState().select(null)} className="text-slate-500 hover:text-slate-200">
              <X size={14} />
            </button>
          </div>
          <p className="mt-1.5 line-clamp-3 text-[11.5px] leading-snug text-slate-400">{organ.description}</p>
          <Link href={`/explorer?focus=${encodeURIComponent(organ.id)}`} className="mt-2 inline-flex items-center gap-1 text-[11.5px] text-cyan-200/80 hover:text-cyan-100">
            Open in Body Explorer <ArrowUpRight size={12} />
          </Link>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Readout() {
  const sim = useSimStore((s) => s.sim);
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={sim} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.25, ease: ease.out }}>
        {sim === "heartbeat" && <HeartReadout />}
        {sim === "circulation" && (
          <div className="flex flex-col gap-3">
            <CirculationLegend />
            <HeartReadout compact />
          </div>
        )}
        {sim === "breathing" && <BreathReadout />}
        {sim === "neural" && <NeuralReadout />}
        {sim === "muscle" && <MuscleReadout />}
      </motion.div>
    </AnimatePresence>
  );
}

function PlaceholderNotice() {
  const model = useAnatomyStore((s) => s.model);
  if (!model.active.isPlaceholder) return null;
  return (
    <div className="pointer-events-auto absolute inset-x-4 top-24 mx-auto flex max-w-md items-start gap-2 rounded-control border border-amber-300/20 bg-warning-surface/90 px-3 py-2 text-[11.5px] leading-snug text-amber-100/80">
      <AlertTriangle size={14} className="mt-px shrink-0" />
      <span>
        <b className="font-semibold">Placeholder geometry.</b> The anatomical model did not load, so the simulations cannot run on it. Reload to try again.
      </span>
    </div>
  );
}

export function LivingHuman() {
  useSimulationStaging();
  const sim = useSimStore((s) => s.sim);
  const c = SIM_BY_ID[sim];

  return (
    // The body doesn't scroll (the viewers are full-screen), so this page scrolls itself on small screens.
    <div className="flex h-screen flex-col overflow-y-auto overflow-x-hidden bg-ink-950 lg:overflow-hidden">
      <TopNav />
      <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
        <aside className="flex shrink-0 flex-col gap-5 border-b border-line p-3 lg:w-[260px] lg:overflow-y-auto lg:border-b-0 lg:border-r lg:p-4" aria-label="Simulation selection">
          <SimSelector />
          <SubControls />
        </aside>

        <main className="relative flex min-w-0 flex-1 flex-col" aria-label="Living Human simulation">
          <div className="relative h-[58vh] min-h-[360px] lg:absolute lg:inset-0 lg:h-auto">
            <LivingCanvas />
            <FloatingLabels />
            <SimLabelsOverlay />
            <ModelStatusOverlay />
            <div className="pointer-events-none absolute inset-0">
              <div className="absolute left-5 top-4 max-w-[60%]">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-slate-500">
                  02 · Living Human · <span style={{ color: c.accent }}>{c.index}</span>
                </p>
                <AnimatePresence mode="wait">
                  <motion.div key={sim} exit={{ opacity: 0, y: -6, transition: { duration: 0.2 } }}>
                    <MaskReveal as="h1" text={c.title} className="font-display text-[26px] font-light leading-tight text-slate-50 lg:text-[32px]" />
                  </motion.div>
                </AnimatePresence>
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-control border border-amber-200/20 bg-ink-950/60 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-amber-100/75">
                  Educational simulation · simplified · not patient data
                </p>
              </div>
              <SelectedCard />
              <PlaceholderNotice />
            </div>
          </div>

          <section
            aria-label="Simulation controls and live values"
            className="relative z-10 grid gap-4 border-t border-line bg-ink-900/90 p-4 backdrop-blur-md lg:absolute lg:inset-x-4 lg:bottom-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-6 lg:rounded-card lg:border"
          >
            <Readout />
            <div className="border-line lg:border-l lg:pl-6">
              <ControlDock />
            </div>
          </section>
        </main>

        <aside className="shrink-0 border-t border-line lg:w-[380px] lg:overflow-y-auto lg:border-l lg:border-t-0" aria-label="Learning mode">
          <LearningPanel />
          <ModelCredit className="px-4 pb-5" />
        </aside>
      </div>
    </div>
  );
}
