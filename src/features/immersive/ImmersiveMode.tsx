"use client";

import { useEffect, useRef, useState } from "react";
import { useMedia } from "@/lib/useMedia";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Eye, Minus, Plus, RotateCcw, RotateCw, X } from "lucide-react";
import { ModelCredit } from "@/components/anatomy/ModelCredit";
import { toast } from "@/components/ui/toast";
import { ORGANS } from "@/data/organs";
import { SYSTEMS } from "@/data/systems";
import { TutorDock } from "@/features/ai-tutor/TutorDock";
import { ModelStatusOverlay } from "@/features/body-explorer/ModelStatusOverlay";
import { GestureControl } from "@/features/gesture-control/GestureControl";
import { useActivity } from "@/features/learning/useActivity";
import { TourGuide } from "@/features/tour-guide/TourGuide";
import { useGuideStore } from "@/features/tour-guide/guideStore";
import { useAnatomyStore } from "@/lib/store";
import { ease } from "@/lib/motion";
import { detectAr, endAr, startAr, useArStore } from "./ar/ar";
import { useImmersiveStore } from "./immersiveStore";
import { scope, showStructure } from "./scope";
import { useImmersiveSession } from "./useImmersiveSession";
import { CheckPanel } from "./ui/CheckPanel";
import { ComparePanel } from "./ui/ComparePanel";
import { Dock } from "./ui/Dock";
import { Guide } from "./ui/Guide";
import { InfoCard } from "./ui/InfoCard";
import { SpatialLabels } from "./ui/SpatialLabels";
import { SystemsPanel } from "./ui/SystemsPanel";
import { TopBar } from "./ui/TopBar";
import { ToursPanel } from "./ui/ToursPanel";

const ImmersiveScene = dynamic(() => import("./scene/ImmersiveScene"), {
  ssr: false,
  loading: () => (
    <div role="status" className="grid h-full place-items-center font-mono text-[10.5px] uppercase tracking-[0.16em] text-slate-500">
      Preparing the scene
    </div>
  ),
});

const GUIDE_SEEN = "hx-immersive-guide";

/** A selection anywhere (body, label, list, tour, gesture) shows that structure, unless a check or tour owns the view. */
function useSelectionFollows() {
  useEffect(
    () =>
      useAnatomyStore.subscribe((s, prev) => {
        if (s.selectedId === prev.selectedId) return;
        const im = useImmersiveStore.getState();
        if (im.tool === "check" || im.tool === "compare") return;
        if (useGuideStore.getState().active) {
          if (s.selectedId) {
            im.find(s.selectedId);
            im.set({ system: ORGANS[s.selectedId]?.system ?? null });
          }
          return;
        }
        if (s.selectedId) return showStructure(s.selectedId);
        if (im.alone) {
          im.set({ alone: false });
          s.isolate(null);
        }
        s.setHighlight(im.system ? s.loadedIds.filter((id) => ORGANS[id]?.system === im.system && im.system !== "integumentary") : []);
      }),
    [],
  );
}

/** Comparing takes the body away and puts the two structures in its place; closing brings it back. */
function useCompareStage() {
  const compare = useImmersiveStore((s) => s.tool === "compare");
  useEffect(() => {
    if (!compare) return;
    const s = useAnatomyStore.getState();
    s.select(null);
    s.isolate(null);
    s.setHighlight([]);
    useAnatomyStore.setState({ hiddenSystems: new Set(SYSTEMS.map((x) => x.id)) });
    s.sendCamera({ type: "reset" });
    return () => {
      useAnatomyStore.setState({ hiddenSystems: new Set() });
      useAnatomyStore.getState().sendCamera({ type: "reset" });
    };
  }, [compare]);
}

const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || !!t.closest("dialog[open]"));

function useKeys(openGuide: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
      const a = useAnatomyStore.getState();
      const im = useImmersiveStore.getState();
      const g = useGuideStore.getState();
      const cam = a.sendCamera;
      if (g.active && (e.key === " " || e.key === "ArrowRight" || e.key === "ArrowLeft") && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        if (e.key === " ") g.setPlaying(!g.playing);
        else g.goTo(Math.max(0, g.step + (e.key === "ArrowRight" ? 1 : -1)));
        return;
      }
      switch (e.key) {
        case "Escape":
          if (im.quiet) im.set({ quiet: false });
          else if (im.tool) im.set({ tool: null });
          else if (im.alone) {
            im.set({ alone: false });
            a.isolate(null);
          } else if (a.selectedId) a.select(null);
          else if (im.system) scope.body();
          else return;
          break;
        case "h":
        case "H":
          im.set({ quiet: !im.quiet });
          break;
        case "l":
        case "L":
          a.toggleLabels();
          break;
        case "r":
        case "R":
          cam({ type: "reset" });
          break;
        case "f":
        case "F":
          if (!a.selectedId) return;
          im.set({ alone: !im.alone });
          a.isolate(im.alone ? null : a.selectedId);
          break;
        case "+":
        case "=":
          cam({ type: "zoom", factor: 0.8 });
          break;
        case "-":
        case "_":
          cam({ type: "zoom", factor: 1.25 });
          break;
        case "ArrowLeft":
        case "ArrowRight":
          if (e.target instanceof HTMLElement && e.target.closest("[role=radiogroup],[role=tablist]")) return;
          cam({ type: "orbit", azimuth: e.key === "ArrowLeft" ? -0.3 : 0.3 });
          break;
        case "ArrowUp":
        case "ArrowDown":
          if (e.target instanceof HTMLElement && e.target.closest("[role=radiogroup],[role=tablist]")) return;
          cam({ type: "orbit", azimuth: 0, elevation: e.key === "ArrowUp" ? 0.2 : -0.2 });
          break;
        case "?":
          openGuide();
          break;
        default:
          return;
      }
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openGuide]);
}

/** Controls shown inside an AR session, over the camera view. */
function ArOverlay({ overlay }: { overlay: React.RefObject<HTMLDivElement | null> }) {
  const running = useArStore((s) => s.session !== null);
  const selected = useAnatomyStore((s) => s.selectedId);
  const step = (scale: number, turn: number) => useArStore.setState((s) => ({ scale: Math.min(1, Math.max(0.12, s.scale * scale)), turn: s.turn + turn }));
  const btn = "grid h-12 w-12 place-items-center rounded-control bg-ink-950/80 text-slate-100";
  return (
    <div ref={overlay} className={running ? "fixed inset-0 z-50 flex flex-col justify-between p-4" : "hidden"}>
      <div className="self-start rounded-control bg-ink-950/80 px-3 py-2 text-[13px] text-slate-100">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-accent">AR · experimental</p>
        <p className="mt-0.5">{selected && ORGANS[selected] ? ORGANS[selected].name : "Tap a structure to name it."}</p>
      </div>
      <div className="flex items-center justify-center gap-2">
        <button type="button" className={btn} aria-label="Turn left" onClick={() => step(1, -0.35)}>
          <RotateCcw size={18} />
        </button>
        <button type="button" className={btn} aria-label="Smaller" onClick={() => step(0.8, 0)}>
          <Minus size={18} />
        </button>
        <button type="button" className={btn} aria-label="Larger" onClick={() => step(1.25, 0)}>
          <Plus size={18} />
        </button>
        <button type="button" className={btn} aria-label="Turn right" onClick={() => step(1, 0.35)}>
          <RotateCw size={18} />
        </button>
        <button type="button" className={`${btn} w-auto px-4 text-[13px]`} onClick={endAr}>
          <X size={16} className="mr-1.5" /> Exit AR
        </button>
      </div>
    </div>
  );
}

export function ImmersiveMode() {
  useActivity();
  const origin = useImmersiveSession();
  useSelectionFollows();
  useCompareStage();
  const small = useMedia("(max-width: 767px)");
  const touch = useMedia("(pointer: coarse)");
  const sheet = useMedia("(max-width: 1023px)");
  const arriving = useImmersiveStore((s) => s.arriving);
  const quiet = useImmersiveStore((s) => s.quiet);
  const tool = useImmersiveStore((s) => s.tool);
  const touring = useGuideStore((s) => s.active);
  const placeholder = useAnatomyStore((s) => s.model.active.isPlaceholder);
  const ar = useArStore((s) => s.session !== null);
  const arError = useArStore((s) => s.error);
  const overlay = useRef<HTMLDivElement>(null);
  const [guide, setGuide] = useState(false);
  useKeys(() => setGuide(true));

  // The guide opens once per visit, after the camera has arrived.
  useEffect(() => {
    if (arriving) return;
    try {
      if (sessionStorage.getItem(GUIDE_SEEN)) return;
      sessionStorage.setItem(GUIDE_SEEN, "1");
    } catch {}
    const t = setTimeout(() => setGuide(true), 400);
    return () => clearTimeout(t);
  }, [arriving]);

  useEffect(() => {
    let live = true;
    void detectAr().then((support) => live && useArStore.setState({ support }));
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (arError) toast(`AR could not start: ${arError}`, { tone: "error" });
  }, [arError]);

  // Starting a tour or a tool closes the other.
  useEffect(() => {
    if (touring) useImmersiveStore.getState().set({ tool: null });
  }, [touring]);

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#080d14] text-slate-100">
      <main aria-label="Immersive 3D anatomy" className="absolute inset-0">
        <ImmersiveScene />
      </main>
      {!ar && (
        <>
          <ModelStatusOverlay />
          <SpatialLabels small={small} />
          <AnimatePresence>
            {arriving && (
              <motion.div key="arrive" exit={{ opacity: 0 }} transition={{ duration: 0.6 }} className="pointer-events-none absolute inset-x-0 bottom-16 flex flex-col items-center gap-2 text-center">
                <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.2, ease: ease.out, delay: 0.6 }} className="font-display text-[26px] tracking-tight text-medical sm:text-[32px]">
                  Inside the human body
                </motion.p>
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 1.6 }} className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-slate-400">
                  {touch ? "Touch" : "Click, drag or press a key"} to take control
                </motion.p>
              </motion.div>
            )}
          </AnimatePresence>

          {quiet ? (
            <button type="button" onClick={() => useImmersiveStore.getState().set({ quiet: false })} className="glass absolute right-3 top-3 inline-flex h-9 items-center gap-1.5 rounded-control px-3 text-[12.5px] text-slate-200">
              <Eye size={14} /> Show interface
            </button>
          ) : (
            !arriving && (
              <div className="pointer-events-none absolute inset-0">
                <TopBar origin={origin} onHelp={() => setGuide(true)} />
                {placeholder && (
                  <p role="alert" className="absolute left-4 top-16 flex max-w-xs items-start gap-2 rounded-control border border-amber-300/20 bg-warning-surface/90 px-3 py-2 text-[12px] leading-snug text-amber-100/85">
                    <AlertTriangle size={14} className="mt-px shrink-0" /> The anatomical model did not load. These are placeholder shapes, not real anatomy.
                  </p>
                )}
                {!(sheet && (touring || tool)) && <InfoCard sheet={sheet} />}
                <AnimatePresence>
                  {tool === "systems" && <SystemsPanel key="systems" sheet={sheet} />}
                  {tool === "tours" && <ToursPanel key="tours" sheet={sheet} />}
                  {tool === "compare" && <ComparePanel key="compare" sheet={sheet} />}
                  {tool === "check" && <CheckPanel key="check" sheet={sheet} />}
                </AnimatePresence>
                <TourGuide launcher={false} place={sheet ? "bottom-[84px] left-2 right-2 !w-auto" : "bottom-[88px] left-4"} lift={sheet ? 0.28 : undefined} />
                <GestureControl />
                <Dock onAr={() => void startAr(overlay.current)} />
                <ModelCredit className="absolute left-3 top-14 max-w-[260px] lg:bottom-1 lg:left-auto lg:right-3 lg:top-auto lg:max-w-[300px] lg:text-right" />
                <AnimatePresence>{guide && <Guide key="guide" touch={touch} onClose={() => setGuide(false)} />}</AnimatePresence>
              </div>
            )
          )}
          <TutorDock />
        </>
      )}
      <ArOverlay overlay={overlay} />
    </div>
  );
}
