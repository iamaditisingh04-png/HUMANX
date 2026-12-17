"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { GraduationCap, HeartPulse, RotateCcw, Search, X } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { CameraControlBar } from "@/components/layout/CameraControlBar";
import { DISEASE_PROFILES, DISEASE_SYSTEMS, getProfile, searchProfiles, type DiseaseProfile } from "@/data/diseaseProfiles";
import { SYSTEM_BY_ID } from "@/data/systems";
import { useAnatomyStore } from "@/lib/store";
import type { SystemId } from "@/types/anatomy";
import { ModelStatusOverlay } from "@/features/body-explorer/ModelStatusOverlay";
import { FloatingLabels } from "@/features/body-explorer/FloatingLabels";
import { useTutorStore } from "@/features/ai-tutor/tutorStore";
import { DiseaseDetails, Disclaimer, type DetailTab } from "./DiseaseDetails";
import { motion } from "framer-motion";
import { useRubberBand } from "@/components/ui/motion/useRubberBand";
import { spring } from "@/lib/motion";

const AnatomyCanvas = dynamic(() => import("@/components/anatomy/AnatomyCanvas"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center">
      <div className="flex w-56 flex-col items-center gap-3 font-mono text-[10px] uppercase tracking-[0.24em] text-slate-500">
        Initialising viewport
        <div className="hx-skeleton h-px w-full" />
      </div>
    </div>
  ),
});

type ViewMode = "affected" | "healthy";

/** Ids of the profile's structures that exist in the loaded model. */
function presentIds(profile: DiseaseProfile, loadedIds: string[]) {
  return profile.affected.map((a) => a.id).filter((id) => loadedIds.includes(id));
}

function Catalogue({ activeId, onChoose }: { activeId: string | null; onChoose: (id: string) => void }) {
  const [term, setTerm] = useState("");
  const [system, setSystem] = useState<SystemId | "all">("all");
  const results = useMemo(() => searchProfiles(term, system), [term, system]);
  const groups = DISEASE_SYSTEMS.map((s) => ({ system: s, items: results.filter((d) => d.system === s) })).filter((g) => g.items.length);
  const listRef = useRef<HTMLElement>(null);
  const bandY = useRubberBand(listRef);

  return (
    <aside className="panel flex shrink-0 flex-col border-b border-line lg:w-[268px] lg:border-b-0 lg:border-r" aria-label="Disease catalogue">
      <div className="px-4 pb-3 pt-4">
        <p className="section-label mb-2.5 flex items-center gap-2">
          <HeartPulse size={12} /> Disease explorer
        </p>
        <label className="flex h-9 items-center gap-2 rounded-[4px] border border-line bg-ink-900 px-2.5 focus-within:border-accent/50">
          <Search size={14} className="text-slate-500" />
          <input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search diseases"
            aria-label="Search diseases by name"
            maxLength={60}
            className="min-w-0 flex-1 bg-transparent text-[12.5px] text-slate-100 placeholder:text-slate-600 focus:outline-none"
          />
          {term && (
            <button type="button" onClick={() => setTerm("")} aria-label="Clear search" className="text-slate-500 hover:text-slate-200">
              <X size={13} />
            </button>
          )}
        </label>
        <div role="group" aria-label="Filter by system" className="mt-2.5 flex flex-wrap gap-1">
          {(["all", ...DISEASE_SYSTEMS] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={system === s}
              onClick={() => setSystem(s)}
              className={`rounded-[3px] border px-2 py-0.5 text-[11px] transition-colors ${
                system === s ? "border-accent/45 bg-accent-soft text-slate-100" : "border-line text-slate-500 hover:border-line-strong hover:text-slate-200"
              }`}
            >
              {s === "all" ? "All" : SYSTEM_BY_ID[s].name}
            </button>
          ))}
        </div>
      </div>

      <nav ref={listRef} aria-label="Diseases" className="thin-scroll max-h-[220px] overflow-y-auto border-t border-line px-2 py-2 lg:max-h-none lg:flex-1">
        <motion.div style={{ y: bandY }}>
        {groups.length === 0 && <p className="px-2 py-3 text-[12px] text-slate-500">No diseases match “{term}”.</p>}
        {groups.map((g) => (
          <div key={g.system} className="mb-2">
            <p className="flex items-center gap-1.5 px-2 py-1 font-mono text-[9.5px] uppercase tracking-[0.14em] text-slate-500">
              <span className="h-[6px] w-[6px] rounded-[1px]" style={{ background: SYSTEM_BY_ID[g.system].color }} />
              {SYSTEM_BY_ID[g.system].name}
            </p>
            <ul>
              {g.items.map((d) => (
                <li key={d.id}>
                  <motion.button
                    type="button"
                    onClick={() => onChoose(d.id)}
                    aria-current={activeId === d.id ? "true" : undefined}
                    whileTap={{ scale: 0.97 }}
                    transition={spring.snap}
                    className={`relative flex w-full items-center justify-between rounded-[6px] px-2 py-2 text-left text-[12.5px] transition-colors ${
                      activeId === d.id ? "text-slate-50" : "text-slate-300 hover:bg-white/[0.04]"
                    }`}
                  >
                    {/* The highlight glides from the previous disease to the chosen one. */}
                    {activeId === d.id && (
                      <motion.span
                        layoutId="hx-disease-selection"
                        transition={spring.soft}
                        className="absolute inset-0 rounded-[6px] bg-accent-soft shadow-[inset_2px_0_0_rgba(58,166,201,0.9)]"
                      />
                    )}
                    <span className="relative">{d.name}</span>
                    <span className="relative font-mono text-[9.5px] text-slate-600">{d.affected.length}</span>
                  </motion.button>
                </li>
              ))}
            </ul>
          </div>
        ))}
        </motion.div>
      </nav>
      <p className="hidden border-t border-line px-4 py-2.5 text-[10px] leading-relaxed text-slate-600 lg:block">
        {DISEASE_PROFILES.length} conditions · medical text from MedlinePlus (NIH/NLM).
      </p>
    </aside>
  );
}

function Welcome({ onChoose }: { onChoose: (id: string) => void }) {
  return (
    <div className="px-4 py-5">
      <h2 className="font-display text-[20px] font-medium tracking-tight text-slate-50">Explore how diseases change the body</h2>
      <p className="mt-2 text-[12.5px] leading-relaxed text-slate-400">
        Choose a condition to highlight the structures it affects, read source-attributed information from MedlinePlus, and compare healthy and affected
        anatomy.
      </p>
      <div className="mt-4">
        <Disclaimer />
      </div>
      <p className="section-label mb-2 mt-5">Start with</p>
      <div className="flex flex-wrap gap-1.5">
        {DISEASE_PROFILES.slice(0, 6).map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => onChoose(d.id)}
            className="rounded-[3px] border border-line px-2 py-1 text-[11.5px] text-slate-400 hover:border-accent/40 hover:text-slate-100"
          >
            {d.name}
          </button>
        ))}
      </div>
    </div>
  );
}

export function DiseaseExplorer() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const profile = getProfile(params.get("id"));
  const [mode, setMode] = useState<ViewMode>("affected");
  const [tab, setTab] = useState<DetailTab>("overview");
  const viewportRef = useRef<HTMLElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const modelReady = useAnatomyStore((s) => s.loadedIds.length > 0);

  const choose = (id: string) => {
    setMode("affected");
    router.replace(`${pathname}?id=${id}`, { scroll: false });
  };

  // Disease → scene: layer, selection reset and camera framing (once per disease).
  useEffect(() => {
    const s = useAnatomyStore.getState();
    useTutorStore.getState().setDisease(profile?.id ?? null);
    if (!modelReady) return;
    s.resetVisibility();
    s.select(null);
    if (!profile) {
      s.setHighlight([]);
      s.setLayerMode("translucent");
      s.sendCamera({ type: "reset" });
      return;
    }
    const ids = presentIds(profile, s.loadedIds);
    s.setLayerMode(profile.system === "nervous" ? "translucent" : "dissected");
    s.sendCamera({ type: "frame", organIds: ids.length ? ids : s.loadedIds, direction: [0.3, 0.1, 1], zoom: 1.05 });
  }, [profile, modelReady]);

  // Healthy / affected toggle only changes emphasis, so the camera stays where the user put it.
  useEffect(() => {
    const s = useAnatomyStore.getState();
    s.setHighlight(profile && mode === "affected" && modelReady ? presentIds(profile, s.loadedIds) : []);
  }, [profile, mode, modelReady]);

  // Leaving the page restores the normal explorer state.
  useEffect(
    () => () => {
      const s = useAnatomyStore.getState();
      s.setHighlight([]);
      s.select(null);
      s.setLayerMode("translucent");
      useTutorStore.getState().setDisease(null);
    },
    [],
  );

  useEffect(() => {
    const onChange = () => setIsFullscreen(document.fullscreenElement === viewportRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else viewportRef.current?.requestFullscreen().catch((err: Error) => console.warn("[HUMANX] fullscreen unavailable:", err.message));
  }, []);

  const returnToNormal = () => {
    setMode("affected");
    router.replace(pathname, { scroll: false });
  };

  return (
    <div className="flex h-screen flex-col bg-ink-950">
      <TopNav />
      <div className="thin-scroll flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        <Catalogue activeId={profile?.id ?? null} onChoose={choose} />

        <main ref={viewportRef} className="relative h-[52vh] min-h-[320px] shrink-0 bg-ink-950 lg:h-auto lg:min-w-0 lg:flex-1" aria-label="3D anatomy viewport">
          <AnatomyCanvas />
          <FloatingLabels />
          <ModelStatusOverlay />
          <div className="pointer-events-none absolute inset-0">
            {profile && (
              <div className="absolute left-3 top-3 flex flex-col items-start gap-2">
                <div className="glass pointer-events-auto flex items-center gap-1 rounded-[6px] p-1" role="group" aria-label="Anatomy view">
                  {(
                    [
                      ["healthy", "Healthy"],
                      ["affected", "Affected"],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={mode === key}
                      onClick={() => setMode(key)}
                      className={`h-7 rounded-[4px] px-3 text-[11.5px] transition-colors ${
                        mode === key ? (key === "affected" ? "bg-red-500/20 text-red-50" : "bg-emerald-500/15 text-emerald-50") : "text-slate-400 hover:text-slate-100"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <p className="glass rounded-[4px] px-2.5 py-1.5 text-[11px] text-slate-300">
                  {mode === "affected" ? (
                    <>
                      <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-red-400" />
                      Highlighting structures affected by {profile.name.toLowerCase()} — normal model, not pathology
                    </>
                  ) : (
                    "Normal anatomy (no highlight)"
                  )}
                </p>
              </div>
            )}
            <div className="absolute right-3 top-3 flex gap-1.5">
              <button
                type="button"
                onClick={() => useTutorStore.getState().setOpen(true)}
                className="glass pointer-events-auto flex h-8 items-center gap-1.5 rounded-[6px] px-2.5 text-[11.5px] text-slate-200 hover:text-white"
              >
                <GraduationCap size={14} aria-hidden /> <span className="sr-only sm:not-sr-only">Ask the tutor</span>
              </button>
              {profile && (
                <button
                  type="button"
                  onClick={returnToNormal}
                  className="glass pointer-events-auto flex h-8 items-center gap-1.5 rounded-[6px] px-2.5 text-[11.5px] text-slate-200 hover:text-white"
                >
                  <RotateCcw size={13} aria-hidden /> <span className="sr-only sm:not-sr-only">Normal anatomy</span>
                </button>
              )}
            </div>
            <div className="absolute inset-x-0 bottom-3 flex justify-center">
              <CameraControlBar isFullscreen={isFullscreen} onToggleFullscreen={toggleFullscreen} handTracking={false} />
            </div>
          </div>
        </main>

        <aside
          className={`panel thin-scroll shrink-0 border-t border-line lg:overflow-y-auto lg:border-l lg:border-t-0 ${tab === "compare" && profile ? "lg:w-[600px]" : "lg:w-[400px]"}`}
          aria-label="Disease details"
        >
          {profile ? <DiseaseDetails key={profile.id} profile={profile} tab={tab} onTab={setTab} /> : <Welcome onChoose={choose} />}
        </aside>
      </div>
    </div>
  );
}
