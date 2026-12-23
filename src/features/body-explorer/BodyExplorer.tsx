"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTouch } from "@/lib/useMedia";
import dynamic from "next/dynamic";
import { AlertTriangle } from "lucide-react";
import { ModelCredit } from "@/components/anatomy/ModelCredit";
import { TopNav } from "@/components/layout/TopNav";
import { SystemsSidebar } from "@/components/layout/SystemsSidebar";
import { CameraControlBar } from "@/components/layout/CameraControlBar";
import { OrganInfoPanel } from "@/features/organ-inspector/OrganInfoPanel";
import { isVariant } from "@/lib/modelConfig";
import { openBody, openBodyWith, useAnatomyStore } from "@/lib/store";
import { ModelStatusOverlay } from "./ModelStatusOverlay";
import { FloatingLabels } from "./FloatingLabels";
import { FocusTitle, FocusVignette } from "./FocusTitle";
import { GestureControl } from "@/features/gesture-control/GestureControl";
import { GestureBridge } from "@/features/gesture-control/GestureBridge";
import { TourGuide } from "@/features/tour-guide/TourGuide";
import { useGestureStore } from "@/features/gesture-control/gestureStore";
import { useTutorStore } from "@/features/ai-tutor/tutorStore";
import { tourLevel } from "@/features/ai-tutor/runAction";
import { setTutorHighlight, watchTutorHighlight } from "@/features/ai-tutor/tutorHighlight";
import { useGuideStore } from "@/features/tour-guide/guideStore";
import { TOURS, type TourId } from "@/features/tour-guide/tourSteps";
import { ORGANS } from "@/data/organs";
import type { LayerMode } from "@/types/anatomy";

const LAYERS: LayerMode[] = ["skin", "translucent", "dissected", "skeletal"];

/**
 * Deep links from the World Hub and the Library:
 * ?focus=<organ> selects and frames a structure once the model has loaded,
 * ?highlight=<organ>,<organ> highlights and frames several, ?tour=<id> starts a guided tour,
 * ?body=female or male opens that body (otherwise one that has the structure is opened),
 * ?layer=<mode> sets the anatomical layer, ?tutor=1 opens the tutor,
 * ?gestures=1 opens the (consent-first) hand-tracking panel — it never starts the camera,
 * ?back=<HUMANX page> shows a way back (in the top bar) to where the student came from.
 * Read once from the URL, so no Suspense boundary is needed for useSearchParams.
 */
function useExplorerDeepLinks() {
  const loadedIds = useAnatomyStore((s) => s.loadedIds);
  const pendingFocus = useRef<string | null>(null);
  const pendingHighlight = useRef<string[]>([]);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const layer = q.get("layer") as LayerMode | null;
    if (layer && LAYERS.includes(layer)) useAnatomyStore.getState().setLayerMode(layer);
    if (q.get("tutor") === "1") useTutorStore.getState().setOpen(true);
    if (q.get("gestures") === "1") useGestureStore.getState().setPanelOpen(true);
    const focus = q.get("focus");
    if (focus && Object.hasOwn(ORGANS, focus)) pendingFocus.current = focus;
    pendingHighlight.current = (q.get("highlight") ?? "").split(",").filter((id) => Object.hasOwn(ORGANS, id));
    const body = q.get("body");
    if (isVariant(body)) openBody(body);
    openBodyWith(pendingFocus.current ? [pendingFocus.current] : pendingHighlight.current);
    const tour = q.get("tour");
    if (tour && Object.hasOwn(TOURS, tour)) useGuideStore.getState().request({ tourId: tour as TourId, level: tourLevel(), step: Math.max(0, Number(q.get("step")) || 0) });
    const unwatch = watchTutorHighlight();
    return () => {
      unwatch();
      useGuideStore.getState().request(null); // left before it could start
    };
  }, []);

  useEffect(() => {
    const ids = pendingHighlight.current.filter((id) => loadedIds.includes(id));
    if (!ids.length) return;
    pendingHighlight.current = [];
    const s = useAnatomyStore.getState();
    s.resetVisibility();
    s.setLayerMode("dissected");
    s.select(null);
    setTutorHighlight(ids);
    requestAnimationFrame(() => s.sendCamera({ type: "frame", organIds: ids, direction: [0.25, 0.08, 1] }));
  }, [loadedIds]);

  useEffect(() => {
    const id = pendingFocus.current;
    if (!id || !loadedIds.includes(id)) return;
    pendingFocus.current = null;
    const s = useAnatomyStore.getState();
    s.select(id);
    // Let the camera controller mount before sending the framing command.
    requestAnimationFrame(() => s.sendCamera({ type: "focus", organId: id }));
  }, [loadedIds]);
}

// three.js touches `window`/WebGL, so the canvas is client-only and code-split.
const AnatomyCanvas = dynamic(() => import("@/components/anatomy/AnatomyCanvas"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center">
      <div className="flex w-56 flex-col items-center gap-3 font-mono text-[10.5px] uppercase tracking-[0.16em] text-slate-500">
        Initialising viewport
        <div className="hx-skeleton h-px w-full" />
      </div>
    </div>
  ),
});

function ModelNotice() {
  const model = useAnatomyStore((s) => s.model);
  if (!model.active.isPlaceholder) return null;
  return (
    <div className="flex max-w-xs items-start gap-2 rounded-control border border-amber-300/20 bg-warning-surface/90 px-3 py-2 text-[11px] leading-snug text-amber-100/80">
      <AlertTriangle size={14} className="mt-px shrink-0" />
      <span>
        {model.status === "fallback" && (
          <>
            <b className="font-semibold">Anatomical model failed to load.</b>{" "}
          </>
        )}
        <b className="font-semibold">Placeholder geometry.</b> Simplified shapes for interface development — not
        medically accurate anatomy.{" "}
        {model.status === "fallback" && (
          <button type="button" onClick={() => useAnatomyStore.getState().retryModel()} className="pointer-events-auto underline hover:text-amber-50">
            Try again
          </button>
        )}
      </span>
    </div>
  );
}

/** How to move the model, for the pointer the student actually has. */
function ControlsHint() {
  const touch = useTouch();
  return (
    <p className="font-mono text-[10px] uppercase leading-[1.7] tracking-[0.14em] text-slate-400">
      {touch ? "Drag rotate · Pinch zoom · Two fingers pan · Tap select" : "Drag rotate · Right-drag pan · Scroll zoom · Click select · Esc clear"}
    </p>
  );
}

export function BodyExplorer() {
  useExplorerDeepLinks();
  const viewportRef = useRef<HTMLElement>(null);
  const handsOpen = useGestureStore((s) => s.panelOpen);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onChange = () => setIsFullscreen(document.fullscreenElement === viewportRef.current);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.fullscreenElement) useAnatomyStore.getState().select(null);
    };
    document.addEventListener("fullscreenchange", onChange);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else viewportRef.current?.requestFullscreen().catch((err: Error) => console.warn("[HUMANX] fullscreen unavailable:", err.message));
  }, []);

  return (
    // Small screens: the body first, then the inspector and the systems list below it; the page scrolls.
    <div className="flex h-screen flex-col overflow-y-auto overflow-x-hidden bg-ink-950 lg:overflow-hidden">
      <TopNav />
      <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
        <SystemsSidebar />

        <main ref={viewportRef} className="relative h-[60vh] min-h-[380px] shrink-0 bg-ink-950 max-lg:order-1 lg:h-auto lg:min-w-0 lg:flex-1" aria-label="3D anatomy viewport">
          <AnatomyCanvas>
            <GestureBridge />
          </AnatomyCanvas>
          <FocusVignette />
          <FloatingLabels />
          <ModelStatusOverlay />

          {/* Overlays: pointer-events-none so they never block the 3D controls */}
          <div className="pointer-events-none absolute inset-0">
            <FocusTitle />
            <TourGuide />
            <div className="absolute right-4 top-14 max-sm:left-4 max-sm:top-auto max-sm:bottom-16">
              <ModelNotice />
            </div>
            <GestureControl />
            <div className="absolute inset-x-0 bottom-4 flex justify-center">
              <CameraControlBar isFullscreen={isFullscreen} onToggleFullscreen={toggleFullscreen} />
            </div>
            <div className="absolute left-4 top-3.5 flex max-w-[calc(100%-11rem)] flex-col gap-1.5 lg:max-w-none">
              {/* The hand-tracking panel opens just below, so the hint makes room for the credit. */}
              {!handsOpen && <ControlsHint />}
              <ModelCredit className="max-w-[460px] max-sm:hidden [&_a]:pointer-events-auto" />
            </div>
          </div>
        </main>

        <OrganInfoPanel />
        {/* The model's licence credit, shown below the panels on phones (the viewport is too small for it). */}
        <ModelCredit className="order-4 px-4 pb-6 pt-2 sm:hidden" />
      </div>
    </div>
  );
}

