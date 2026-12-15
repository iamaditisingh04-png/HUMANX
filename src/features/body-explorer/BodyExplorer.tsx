"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AlertTriangle } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { SystemsSidebar } from "@/components/layout/SystemsSidebar";
import { CameraControlBar } from "@/components/layout/CameraControlBar";
import { OrganInfoPanel } from "@/features/organ-inspector/OrganInfoPanel";
import { useAnatomyStore } from "@/lib/store";
import { ModelStatusOverlay } from "./ModelStatusOverlay";
import { FloatingLabels } from "./FloatingLabels";
import { GestureControl } from "@/features/gesture-control/GestureControl";
import { GestureBridge } from "@/features/gesture-control/GestureBridge";
import { TourGuide } from "@/features/tour-guide/TourGuide";

// three.js touches `window`/WebGL, so the canvas is client-only and code-split.
const AnatomyCanvas = dynamic(() => import("@/components/anatomy/AnatomyCanvas"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center font-mono text-[10px] uppercase tracking-[0.2em] text-slate-600">
      Initialising viewport
    </div>
  ),
});

function ModelNotice() {
  const model = useAnatomyStore((s) => s.model);
  if (!model.active.isPlaceholder) return null;
  return (
    <div className="flex max-w-xs items-start gap-2 rounded-[4px] border border-amber-300/20 bg-[#17130c]/90 px-3 py-2 text-[11px] leading-snug text-amber-100/80">
      <AlertTriangle size={14} className="mt-px shrink-0" />
      <span>
        {model.status === "fallback" && (
          <>
            <b className="font-semibold">Anatomical model failed to load.</b>{" "}
          </>
        )}
        <b className="font-semibold">Placeholder geometry.</b> Simplified shapes for interface development — not
        medically accurate anatomy.
      </span>
    </div>
  );
}

function Attribution() {
  const attribution = useAnatomyStore((s) => s.model.active.attribution);
  if (!attribution) return null;
  return (
    <p className="pointer-events-auto max-w-[420px] font-mono text-[9px] leading-relaxed text-slate-600">
      Model: {attribution}.{" "}
      <a className="underline hover:text-slate-400" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">
        License
      </a>
    </p>
  );
}

export function BodyExplorer() {
  const viewportRef = useRef<HTMLElement>(null);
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
    <div className="flex h-screen flex-col bg-ink-950">
      <TopNav />
      <div className="flex min-h-0 flex-1">
        <SystemsSidebar />

        <main ref={viewportRef} className="relative min-w-0 flex-1 bg-ink-950" aria-label="3D anatomy viewport">
          <AnatomyCanvas>
            <GestureBridge />
          </AnatomyCanvas>
          <FloatingLabels />
          <ModelStatusOverlay />

          {/* Overlays: pointer-events-none so they never block the 3D controls */}
          <div className="pointer-events-none absolute inset-0">
            <TourGuide />
            <div className="absolute right-4 top-14">
              <ModelNotice />
            </div>
            <GestureControl />
            <div className="absolute inset-x-0 bottom-4 flex justify-center">
              <CameraControlBar isFullscreen={isFullscreen} onToggleFullscreen={toggleFullscreen} />
            </div>
            <div className="absolute left-4 top-3.5 flex flex-col gap-1.5">
              <p className="font-mono text-[9px] uppercase leading-[1.7] tracking-[0.14em] text-slate-600">
                Drag rotate · Right-drag pan · Scroll zoom · Click select · Esc clear
              </p>
              <Attribution />
            </div>
          </div>
        </main>

        <OrganInfoPanel />
      </div>
    </div>
  );
}
