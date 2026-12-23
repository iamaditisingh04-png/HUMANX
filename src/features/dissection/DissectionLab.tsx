"use client";

import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle } from "lucide-react";
import { ModelCredit } from "@/components/anatomy/ModelCredit";
import { TopNav } from "@/components/layout/TopNav";
import { MaskReveal } from "@/components/ui/motion/MaskReveal";
import { ModelStatusOverlay } from "@/features/body-explorer/ModelStatusOverlay";
import { ORGANS } from "@/data/organs";
import { inModel, variantsWith } from "@/lib/modelConfig";
import { currentBody, openBody, useAnatomyStore } from "@/lib/store";
import { SEQUENCE_BY_ID } from "./content/sequences";
import { LAYERS, labelledInExplodedView, type LayerId } from "./layers";
import { homeCamera, stageAlpha, useLabStore } from "./labStore";
import { labelNodes } from "./scene/labels";
import { useSectionStore } from "./scene/sectionStore";
import { Dock } from "./ui/Dock";
import { LayerPanel, ProgressPanel } from "./ui/LayerPanel";
import { SidePanel } from "./ui/Panels";
import { SectionView } from "./ui/SectionView";

// The shared anatomy viewport plus the dissection layers. Client-only (WebGL).
const DissectionCanvas = dynamic(() => import("./scene/DissectionCanvas"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center">
      <div className="flex w-56 flex-col items-center gap-3 font-mono text-[10.5px] uppercase tracking-[0.16em] text-slate-500">
        Preparing the lab
        <div className="hx-skeleton h-px w-full" />
      </div>
    </div>
  ),
});

const WIDE = "(min-width: 1024px)";
const isWide = () => window.matchMedia(WIDE).matches;

/** Enters the lab with an intact body and hands the viewer back unchanged on leaving. */
function useLabSession() {
  useEffect(() => {
    const a = useAnatomyStore.getState();
    a.select(null);
    a.hover(null);
    a.resetVisibility();
    a.setLayerMode("skin");
    useLabStore.getState().hydrateProgress();
    return () => {
      const s = useAnatomyStore.getState();
      useLabStore.getState().leave();
      s.select(null);
      s.hover(null);
      s.resetVisibility();
      s.setLayerMode("translucent");
    };
  }, []);

  // Selecting a structure counts as examining it, and opens the inspector unless a lesson is running.
  useEffect(
    () =>
      useAnatomyStore.subscribe((s, p) => {
        if (!s.selectedId || s.selectedId === p.selectedId) return;
        const lab = useLabStore.getState();
        if (lab.panel === "check" && lab.staging) return; // a quiz answer is not an examination
        lab.examine(s.selectedId);
        if (!lab.staging) lab.set({ panel: "inspect" });
      }),
    [],
  );
}

/**
 * Deep links from learning paths and courses: ?guide=<sequence> starts a guided dissection,
 * ?layer=<layer> shows one layer on its own. Read once, after the model has loaded.
 */
function useDissectionDeepLinks() {
  const loaded = useAnatomyStore((s) => s.loadedIds.length > 0);
  const done = useRef(false);
  useEffect(() => {
    const guide = new URLSearchParams(window.location.search).get("guide");
    if (guide && Object.hasOwn(SEQUENCE_BY_ID, guide)) {
      const v = variantsWith(SEQUENCE_BY_ID[guide].requires);
      if (v.length && !v.includes(currentBody())) openBody(v[0]);
    }
  }, []);
  useEffect(() => {
    if (!loaded || done.current) return;
    done.current = true;
    const q = new URLSearchParams(window.location.search);
    const guide = q.get("guide");
    const layer = q.get("layer");
    const lab = useLabStore.getState();
    if (guide && Object.hasOwn(SEQUENCE_BY_ID, guide)) {
      lab.startGuide(guide);
      lab.set({ panel: "guide" });
    } else if (layer && LAYERS.some((l) => l.id === layer)) lab.soloLayer(layer as LayerId);
  }, [loaded]);
}

/** A different body is a different dissection: structures removed from one must not go missing in the other. */
function useFreshBody() {
  const variant = useAnatomyStore((s) => s.variant);
  const was = useRef(variant);
  useEffect(() => {
    if (was.current === variant) return;
    was.current = variant;
    const lab = useLabStore.getState();
    const g = lab.guide && SEQUENCE_BY_ID[lab.guide.id];
    if (g && !g.requires.every((id) => inModel(variant, id))) lab.exitGuide();
    lab.set({ staging: null });
    lab.resetDissection();
  }, [variant]);
}

/** Sets the view for the current guided step, and frames it. */
function useGuideStaging() {
  const guide = useLabStore((s) => s.guide);
  const loadedIds = useAnatomyStore((s) => s.loadedIds);
  useEffect(() => {
    if (!guide || guide.paused || !loadedIds.length) return;
    const step = SEQUENCE_BY_ID[guide.id].steps[guide.step];
    const a = useAnatomyStore.getState();
    a.select(null);
    useLabStore.getState().set({ staging: { hidden: step.hide, highlight: step.highlight }, mode: "dissect" });
    a.sendCamera({ type: "frame", organIds: step.frame, direction: step.direction ?? [0, 0.06, 1], zoom: step.zoom ?? 1, lift: isWide() ? 0.06 : 0 });
  }, [guide, loadedIds]);
}

/** Moves the camera to suit the mode: everything in view when exploded, facing the cut in a section. */
function useModeCamera() {
  const mode = useLabStore((s) => s.mode);
  const axis = useLabStore((s) => s.axis);
  const flip = useLabStore((s) => s.flip);
  const previous = useRef(mode);
  useEffect(() => {
    const a = useAnatomyStore.getState();
    const was = previous.current;
    previous.current = mode;
    const lift = isWide() ? 0.05 : 0;
    const all = a.loadedIds.filter((id) => id !== "skin");
    if (mode === "explode") a.sendCamera({ type: "frame", organIds: all, direction: [0.5, 0.12, 1], zoom: 1.3, lift });
    else if (mode === "section") {
      const f = flip ? -1 : 1;
      if (axis === "axial") a.sendCamera({ type: "frame", organIds: ["rib_cage"], direction: [0.15, 0.95 * f, 0.75], zoom: 1.7, lift });
      else if (axis === "coronal") a.sendCamera({ type: "frame", organIds: all, direction: [0.3 * f, 0.08, f], zoom: 1.05, lift });
      else a.sendCamera({ type: "frame", organIds: all, direction: [f, 0.08, 0.3], zoom: 1.05, lift });
    } else if (was !== "dissect" && !useLabStore.getState().staging) homeCamera();
  }, [mode, axis, flip]);

  // An axial plane can travel the whole height: follow it once it settles.
  const y = useLabStore((s) => (s.mode === "section" && s.axis === "axial" ? s.plane.axial : null));
  const first = useRef(true);
  useEffect(() => {
    if (y === null) {
      first.current = true;
      return;
    }
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => {
      const { centres } = useSectionStore.getState();
      const near = ["skull", "rib_cage", "pelvis", "femur_left", "tibia_fibula_left", "foot_bones_left"].filter((id) => centres[id]).sort((p, q) => Math.abs(centres[p][1] - y) - Math.abs(centres[q][1] - y))[0];
      const pair = near?.endsWith("_left") ? [near, near.replace("_left", "_right")] : [near];
      const f = useLabStore.getState().flip ? -1 : 1;
      if (near) useAnatomyStore.getState().sendCamera({ type: "frame", organIds: pair, direction: [0.15, 0.95 * f, 0.75], zoom: near === "rib_cage" ? 1.7 : 1.9, lift: isWide() ? 0.05 : 0 });
    }, 350);
    return () => clearTimeout(t);
  }, [y]);
}

/** Keyboard shortcuts for the toolbar, ignored while typing or adjusting a control. */
function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable=true]")) return;
      const lab = useLabStore.getState();
      const a = useAnatomyStore.getState();
      const id = a.selectedId;
      const k = e.key.toLowerCase();
      if (k === "escape") {
        if (lab.dissection.isolated && !lab.staging) lab.isolate(null);
        else a.select(null);
        return;
      }
      if (lab.staging || e.altKey) return;
      if (e.ctrlKey || e.metaKey) {
        if (k === "z" && !e.shiftKey) lab.undo();
        else if (k === "y" || k === "z") lab.redo();
        else return;
        e.preventDefault();
        return;
      }
      if (!id) return;
      const alpha = stageAlpha(id, lab);
      if (k === "h") {
        if (alpha > 0) lab.hide([id]);
        else lab.reveal([id]);
      } else if (k === "i") lab.isolate(lab.dissection.isolated === id ? null : id);
      else if (k === "t" && alpha > 0) lab.setAlpha([id], alpha < 1 ? 1 : 0.25, true);
      else if (k === "f" && alpha > 0) a.sendCamera({ type: "focus", organId: id });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

const subscribeWide = (cb: () => void) => {
  const m = window.matchMedia(WIDE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/** Names with leader lines; positions come from LabelLayout inside the canvas. */
function LabLabels() {
  const lab = useLabStore();
  const wide = useSyncExternalStore(subscribeWide, isWide, () => true);
  const selected = useAnatomyStore((s) => s.selectedId);
  const hovered = useAnatomyStore((s) => s.hoveredId);
  const show = useAnatomyStore((s) => s.showLabels);
  const loadedIds = useAnatomyStore((s) => s.loadedIds);

  const { mode, staging, guide } = lab;
  const ids = useMemo(() => {
    if (!show) return [];
    // A label would give the answer away while a question is open.
    if (staging && (!guide || guide.paused)) return [];
    const asking = !!guide && !guide.paused && SEQUENCE_BY_ID[guide.id].steps[guide.step].question?.kind === "find";
    const current = asking ? [] : [selected, hovered].filter((x): x is string => !!x);
    const base = staging ? staging.highlight : mode === "explode" && wide ? loadedIds.filter(labelledInExplodedView) : [];
    return [...new Set([...base, ...current])].filter((id) => ORGANS[id] && stageAlpha(id, { dissection: lab.dissection, staging, mode }) > 0);
  }, [show, staging, guide, selected, hovered, mode, wide, loadedIds, lab.dissection]);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {ids.map((id) => (
        <LabLabel key={id} id={id} strong={id === selected} />
      ))}
    </div>
  );
}

function LabLabel({ id, strong }: { id: string; strong: boolean }) {
  const text = useRef<HTMLSpanElement>(null);
  const line = useRef<SVGLineElement>(null);
  const dot = useRef<SVGCircleElement>(null);
  useEffect(() => {
    if (text.current && line.current && dot.current) labelNodes.set(id, { text: text.current, line: line.current, dot: dot.current });
    return () => {
      labelNodes.delete(id);
    };
  }, [id]);
  return (
    <>
      <svg className="absolute inset-0 h-full w-full">
        <line ref={line} stroke={strong ? "rgba(101,214,232,0.85)" : "rgba(190,204,220,0.32)"} strokeWidth="1" style={{ opacity: 0 }} />
        <circle ref={dot} r={strong ? 3 : 2} fill={strong ? "#8fdcf2" : "rgba(220,230,240,0.75)"} style={{ opacity: 0 }} />
      </svg>
      <span
        ref={text}
        style={{ opacity: 0 }}
        className={`absolute left-0 top-0 whitespace-nowrap rounded-xs bg-ink-950/75 px-1.5 text-[11.5px] leading-[18px] ${strong ? "text-cyan-50" : "text-slate-300"}`}
      >
        {ORGANS[id].name}
      </span>
    </>
  );
}

function Notices() {
  const model = useAnatomyStore((s) => s.model);
  const count = useAnatomyStore((s) => s.loadedIds.length);
  if (model.active.isPlaceholder)
    return (
      <p className="pointer-events-auto mt-2 flex max-w-sm items-start gap-2 rounded-control border border-amber-300/20 bg-warning-surface/90 px-3 py-2 text-[11.5px] leading-snug text-amber-100/80">
        <AlertTriangle size={14} className="mt-px shrink-0" />
        Placeholder geometry: the anatomical model did not load. These simplified shapes are not accurate anatomy.
      </p>
    );
  return (
    <p className="mt-2 hidden max-w-[330px] text-[11px] leading-snug text-slate-500 lg:block">
      Simplified educational model with {count || "45"} structures. Many real tissues are not included.
    </p>
  );
}

const MODE_TITLE = { dissect: "Dissection Lab", explode: "Exploded view", section: "Cross-section" } as const;

export function DissectionLab() {
  useLabSession();
  useGuideStaging();
  useFreshBody();
  useDissectionDeepLinks();
  useModeCamera();
  useShortcuts();
  const mode = useLabStore((s) => s.mode);

  return (
    // The body doesn't scroll (the viewers are full-screen), so this page scrolls itself on small screens.
    <div className="flex h-screen flex-col overflow-y-auto overflow-x-hidden bg-ink-950 lg:overflow-hidden">
      <TopNav />
      <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
        <main className="relative flex min-w-0 flex-1 flex-col lg:order-2" aria-label="Dissection table">
          <div className="relative h-[58vh] min-h-[360px] lg:absolute lg:inset-0 lg:h-auto">
            <DissectionCanvas />
            <LabLabels />
            <ModelStatusOverlay />
            <div className="pointer-events-none absolute left-5 top-4 max-w-[70%]">
              <AnimatePresence mode="wait">
                <motion.div key={mode} exit={{ opacity: 0, y: -6, transition: { duration: 0.18 } }}>
                  <MaskReveal as="h1" text={MODE_TITLE[mode]} className="font-display text-[24px] font-light leading-tight text-slate-50 lg:text-[28px]" />
                </motion.div>
              </AnimatePresence>
              <Notices />
            </div>
            {mode === "section" && (
              <div className="absolute right-4 top-4 hidden lg:block">
                <SectionView />
              </div>
            )}
          </div>
          <Dock />
          {mode === "section" && (
            <div className="border-t border-line p-3 lg:hidden">
              <SectionView />
            </div>
          )}
        </main>

        <aside className="thin-scroll flex shrink-0 flex-col gap-5 border-line p-3 max-lg:border-t lg:order-1 lg:w-[280px] lg:overflow-y-auto lg:border-r lg:p-4" aria-label="Layers and progress">
          <LayerPanel />
          <ProgressPanel />
          <p className="px-1 text-[11px] leading-relaxed text-slate-500 lg:hidden">Simplified educational model. Many real tissues are not included.</p>
          <ModelCredit className="px-1" />
        </aside>

        <aside className="thin-scroll shrink-0 border-t border-line lg:order-3 lg:w-[350px] lg:overflow-y-auto lg:border-l lg:border-t-0" aria-label="Learning">
          <SidePanel />
        </aside>
      </div>
    </div>
  );
}
