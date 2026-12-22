"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { GraduationCap, Microscope, X } from "lucide-react";
import { ModelCredit } from "@/components/anatomy/ModelCredit";
import { TopNav } from "@/components/layout/TopNav";
import { CameraControlBar } from "@/components/layout/CameraControlBar";
import { Button } from "@/components/ui/Button";
import { confirmAction } from "@/components/ui/confirm";
import { EmptyState, ProgressBar } from "@/components/ui/feedback";
import { CheckDraw, Odometer } from "@/components/ui/motion/numbers";
import { useRubberBand } from "@/components/ui/motion/useRubberBand";
import { Pills } from "@/components/ui/Pills";
import { SearchField } from "@/components/ui/SearchField";
import { toast } from "@/components/ui/toast";
import { DISEASE_PROFILES, DISEASE_SYSTEMS, getProfile, searchProfiles, inSentence, type DiseaseProfile } from "@/data/diseaseProfiles";
import { PATHOLOGY } from "@/data/pathology";
import { SYSTEM_BY_ID } from "@/data/systems";
import { spring } from "@/lib/motion";
import { useAnatomyStore } from "@/lib/store";
import { useScrollMemory } from "@/lib/useScrollMemory";
import type { SystemId } from "@/types/anatomy";
import { ModelStatusOverlay } from "@/features/body-explorer/ModelStatusOverlay";
import { FloatingLabels } from "@/features/body-explorer/FloatingLabels";
import { useTutorStore } from "@/features/ai-tutor/tutorStore";
import { useLabStore, type Comparison, type LabPanel, type LabView } from "@/features/pathology-lab/labStore";
import { Challenges } from "@/features/pathology-lab/ui/Challenges";
import { Investigate } from "@/features/pathology-lab/ui/Investigate";
import { MechanismControls, MechanismView } from "@/features/pathology-lab/ui/MechanismView";
import { PathologyTour, TOURS } from "@/features/pathology-lab/ui/PathologyTour";
import { DiseaseDetails, Disclaimer, type DetailTab } from "./DiseaseDetails";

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
  useScrollMemory(listRef, "pathology-catalogue");
  const progress = useLabStore((s) => s.progress);
  const investigated = Object.keys(progress.investigated).length;
  const hasProgress = investigated > 0 || progress.tours.length > 0 || Object.keys(progress.challenges).length > 0;

  return (
    <aside className="panel flex shrink-0 flex-col border-b border-line lg:w-[276px] lg:border-b-0 lg:border-r" aria-label="Condition catalogue">
      <div className="px-4 pb-3 pt-4">
        <h1 className="mb-3 flex items-center gap-2 text-[14px] font-medium text-slate-50">
          <Microscope size={15} aria-hidden className="text-accent-strong" /> Pathology Lab
        </h1>
        <SearchField label="Find a condition" value={term} onChange={setTerm} example="asthma, COPD" maxLength={60} />
        <div role="group" aria-label="Filter by system" className="mt-2.5 flex flex-wrap gap-1.5">
          {(["all", ...DISEASE_SYSTEMS] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={system === s}
              onClick={() => setSystem(s)}
              className={`h-7 rounded-control border px-2 text-[12px] transition-colors ${
                system === s ? "border-accent-strong/60 bg-accent-soft text-slate-50" : "border-line text-slate-400 hover:border-line-strong hover:text-slate-100"
              }`}
            >
              {s === "all" ? "All" : SYSTEM_BY_ID[s].name}
            </button>
          ))}
        </div>
      </div>

      <nav ref={listRef} aria-label="Conditions" className="thin-scroll max-h-[240px] overflow-y-auto border-t border-line px-2 py-2 lg:max-h-none lg:flex-1">
        <motion.div style={{ y: bandY }}>
          {groups.length === 0 && (
            <div className="px-2">
              <EmptyState
                title={term ? `No condition matches “${term}”` : "Nothing in this system"}
                action={
                  <Button
                    size="sm"
                    onClick={() => {
                      setTerm("");
                      setSystem("all");
                    }}
                  >
                    Show all conditions
                  </Button>
                }
              >
                Search by name, short form (CAD, MS) or everyday term (high blood pressure). For anything else, use the Library.
              </EmptyState>
            </div>
          )}
          {groups.map((g) => (
            <div key={g.system} className="mb-2">
              <p className="flex items-center gap-2 px-2 py-1.5 text-[12px] text-slate-400">
                <span className="h-[7px] w-[7px] rounded-[2px]" style={{ background: SYSTEM_BY_ID[g.system].color }} />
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
                      className={`relative flex min-h-9 w-full items-center justify-between gap-2 rounded-control px-2 text-left text-[13px] transition-colors ${
                        activeId === d.id ? "font-medium text-slate-50" : "text-slate-300 hover:bg-white/[0.04]"
                      }`}
                    >
                      {/* The highlight glides from the previous condition to the chosen one. */}
                      {activeId === d.id && (
                        <motion.span
                          layoutId="hx-disease-selection"
                          transition={spring.soft}
                          className="absolute inset-0 rounded-control bg-accent-soft shadow-[inset_2px_0_0_rgba(56,191,199,1)]"
                        />
                      )}
                      <span className="relative">{d.name}</span>
                      <span className="relative flex items-center gap-1.5 text-[11.5px] text-slate-500">
                        {PATHOLOGY[d.id].simulation && <span title="Has a mechanism simulation">3D</span>}
                        {d.id in progress.investigated && <CheckDraw size={13} label="Investigated" />}
                      </span>
                    </motion.button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </motion.div>
      </nav>
      <div className="hidden border-t border-line px-4 py-3 lg:block">
        <div className="flex items-baseline justify-between text-[12px] text-slate-400">
          <span>
            Investigated <Odometer value={investigated} className="text-slate-100" /> of {DISEASE_PROFILES.length}
          </span>
          {hasProgress && (
            <button
              type="button"
              onClick={async () => {
                const ok = await confirmAction({
                  title: "Clear your Pathology Lab progress?",
                  body: "Investigations, finished tours and challenge totals on this device will be removed. This can't be undone.",
                  confirm: "Clear progress",
                });
                if (!ok) return;
                useLabStore.getState().clearProgress();
                toast("Progress cleared", { tone: "info" });
              }}
              className="text-[11.5px] text-slate-500 hover:text-red-200"
            >
              Clear
            </button>
          )}
        </div>
        <ProgressBar value={investigated} max={DISEASE_PROFILES.length} label="Conditions investigated" className="mt-2" />
        <ModelCredit className="mt-3" />
      </div>
    </aside>
  );
}

function Welcome({ onChoose }: { onChoose: (id: string) => void }) {
  return (
    <div className="px-4 pb-6 pt-4">
      <h2 className="font-display text-[22px] leading-snug text-medical">Follow how a disease changes the body</h2>
      <p className="measure mt-2 text-[13.5px] leading-relaxed text-slate-300">
        Choose a condition to see which structures it affects, how it develops, and what separates healthy from changed tissue. {DISEASE_PROFILES.length} conditions, each with its sources.
      </p>
      <p className="mb-2 mt-5 text-[13px] font-medium text-slate-200">Start with one you can see in 3D</p>
      <div className="flex flex-wrap gap-1.5">
        {TOURS.map((d) => (
          <Button key={d.id} size="sm" onClick={() => onChoose(d.id)}>
            {d.name}
          </Button>
        ))}
      </div>
      <div className="mt-5">
        <Disclaimer />
      </div>
    </div>
  );
}

const PANELS: { key: LabPanel; label: string }[] = [
  { key: "learn", label: "Learn" },
  { key: "investigate", label: "Investigate" },
  { key: "tour", label: "Tour" },
  { key: "challenge", label: "Challenge" },
];

export function DiseaseExplorer() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const profile = getProfile(params.get("id"));
  const sim = profile ? PATHOLOGY[profile.id].simulation : null;
  const { panel, view, mode, quiz, focus, sceneKey } = useLabStore();
  const { setPanel, setView, setMode, openCondition } = useLabStore.getState();
  const [tab, setTab] = useState<DetailTab>("overview");
  const viewportRef = useRef<HTMLElement>(null);
  const asideRef = useRef<HTMLElement>(null);
  useScrollMemory(asideRef, `pathology-${panel}-${profile?.id ?? "none"}-${tab}`);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const modelReady = useAnatomyStore((s) => s.loadedIds.length > 0);
  const mechanism = view === "mechanism" && !!sim;

  const choose = useCallback(
    (id: string | null) => {
      openCondition();
      router.replace(id ? `${pathname}?id=${id}` : pathname, { scroll: false });
    },
    [openCondition, pathname, router],
  );

  useEffect(() => {
    useLabStore.getState().loadProgress();
    // Deep links from learning paths and courses: ?panel=<learn|investigate|tour|challenge>, ?compare=1
    // (healthy beside affected, only for conditions with a mechanism view).
    const q = new URLSearchParams(window.location.search);
    const p = q.get("panel");
    if (p === "learn" || p === "investigate" || p === "tour" || p === "challenge") useLabStore.getState().setPanel(p);
    const id = getProfile(q.get("id"))?.id;
    if (q.get("compare") === "1" && id && PATHOLOGY[id].simulation) {
      useLabStore.getState().setView("mechanism");
      useLabStore.getState().setMode("compare");
    }
    return () => {
      const lab = useLabStore.getState();
      lab.openCondition();
      lab.setPanel("learn");
    };
  }, []);

  // Condition → scene: layer, selection reset and camera framing.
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
  }, [profile, modelReady, sceneKey]);

  // Healthy / affected only changes emphasis, so the camera stays where the user put it.
  // A tour step may put its own structures in focus instead.
  useEffect(() => {
    if (!modelReady) return;
    const s = useAnatomyStore.getState();
    s.setHighlight(mode === "healthy" ? [] : (focus ?? (profile ? presentIds(profile, s.loadedIds) : [])));
    if (focus?.length) s.sendCamera({ type: "frame", organIds: focus, direction: [0.3, 0.1, 1], zoom: 1.05 });
  }, [profile, mode, focus, modelReady, sceneKey]);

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

  return (
    <div className="flex h-screen flex-col bg-ink-950">
      <TopNav />
      <div className="thin-scroll flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        <Catalogue activeId={profile?.id ?? null} onChoose={choose} />

        <main ref={viewportRef} className="flex shrink-0 flex-col bg-ink-950 lg:min-w-0 lg:flex-1" aria-label="3D view">
          <div className="relative h-[52vh] min-h-[320px] lg:h-auto lg:min-h-0 lg:flex-1">
            <AnatomyCanvas paused={mechanism} />
            {!mechanism && focus?.length !== 0 && <FloatingLabels />}
            {!mechanism && <ModelStatusOverlay />}
            <AnimatePresence>{mechanism && sim && <MechanismView key={sim} sim={sim} />}</AnimatePresence>

            <div className="pointer-events-none absolute inset-0 z-30">
              {/* During a challenge (focus is empty on purpose) these would give the answer away. */}
              {profile && !quiz && focus?.length !== 0 && (
                <div className="absolute left-3 top-3 flex max-w-[calc(100%-1.5rem)] flex-col items-start gap-2">
                  <div className="pointer-events-auto flex flex-wrap gap-2">
                    <Pills
                      label="What to look at"
                      value={mechanism ? "mechanism" : "body"}
                      onChange={(v: LabView) => setView(v)}
                      items={[
                        { key: "body", label: "In the body" },
                        { key: "mechanism", label: "Mechanism", disabled: !sim, title: sim ? "Simplified 3D simulation" : "No simulation for this condition yet" },
                      ]}
                    />
                    <Pills
                      label="Healthy or affected"
                      value={mode}
                      onChange={(m: Comparison) => setMode(m)}
                      items={[
                        { key: "healthy", label: "Healthy" },
                        { key: "affected", label: "Affected" },
                        ...(mechanism ? [{ key: "compare" as const, label: "Side by side" }] : []),
                      ]}
                    />
                  </div>
                  {!mechanism && (
                    <p className="glass rounded-control px-2.5 py-1.5 text-[12px] leading-snug text-slate-300">
                      {mode === "healthy" ? "Normal anatomy." : `Structures affected by ${inSentence(profile.name)} are highlighted on a normal model, not a diseased one.`}
                      {!sim && " No mechanism simulation for this condition yet."}
                    </p>
                  )}
                </div>
              )}
              <div className="absolute right-3 top-3 hidden gap-1.5 xl:flex">
                <Button size="sm" variant="ai" icon={GraduationCap} className="pointer-events-auto" onClick={() => useTutorStore.getState().setOpen(true)}>
                  Ask the tutor
                </Button>
                {profile && panel === "learn" && (
                  <Button size="sm" icon={X} className="glass pointer-events-auto" onClick={() => choose(null)}>
                    Close condition
                  </Button>
                )}
              </div>
              {!mechanism && (
                <div className="absolute inset-x-0 bottom-3 flex justify-center">
                  <CameraControlBar isFullscreen={isFullscreen} onToggleFullscreen={toggleFullscreen} handTracking={false} />
                </div>
              )}
            </div>
          </div>
          {mechanism && sim && profile && <MechanismControls diseaseId={profile.id} sim={sim} />}
        </main>

        <aside
          ref={asideRef}
          className={`panel thin-scroll shrink-0 border-t border-line lg:overflow-y-auto lg:border-l lg:border-t-0 ${tab === "compare" && profile && panel === "learn" && !mechanism ? "lg:w-[580px]" : "lg:w-[400px]"}`}
          aria-label="Learning panel"
        >
          <div className="sticky top-0 z-10 border-b border-line bg-ink-900/95 px-4 py-2.5 backdrop-blur">
            <Pills kind="tabs" label="Learning mode" panelId="hx-lab-panel" value={panel} onChange={setPanel} items={PANELS} />
          </div>
          <div id="hx-lab-panel" role="tabpanel" aria-label={PANELS.find((x) => x.key === panel)?.label}>
            {panel === "learn" && (profile ? <DiseaseDetails key={profile.id} profile={profile} tab={tab} onTab={setTab} /> : <Welcome onChoose={choose} />)}
            {panel === "investigate" && <Investigate key={profile?.id ?? "none"} profile={profile} onChoose={choose} />}
            {panel === "tour" && <PathologyTour key={profile?.id ?? "none"} profile={profile} onChoose={choose} />}
            {panel === "challenge" && <Challenges profile={profile} onShow={choose} />}
          </div>
          <ModelCredit className="px-4 pb-6 lg:hidden" />
        </aside>
      </div>
    </div>
  );
}
