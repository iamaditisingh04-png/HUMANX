"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import { ModelCredit } from "@/components/anatomy/ModelCredit";
import { TopNav } from "@/components/layout/TopNav";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { SkeletonHandoff } from "@/components/ui/feedback";
import { MaskReveal } from "@/components/ui/motion/MaskReveal";
import { TextDecode } from "@/components/ui/motion/numbers";
import { Pills } from "@/components/ui/Pills";
import { getTopic, membersOfBase } from "@/data/topics";
import { confirmAction } from "@/components/ui/confirm";
import { toast } from "@/components/ui/toast";
import { ModelStatusOverlay } from "@/features/body-explorer/ModelStatusOverlay";
import { duration, ease, prefersReducedMotion } from "@/lib/motion";
import { useAnatomyStore } from "@/lib/store";
import { loadArena, useArenaStore } from "./arenaStore";
import { getQuestion } from "./bank/all";
import { is3D, MODES, type Setup } from "./engine";
import { answered, questionAt, type Run } from "./record";
import { BadgeList } from "./ui/Badges";
import { Hub } from "./ui/Hub";
import { ProgressView } from "./ui/ProgressView";
import { ResultView } from "./ui/ResultView";
import { levelLabel, RunView, runTitle } from "./ui/RunView";
import { useArenaStage, useBody, useWide, type StageView } from "./useArenaStage";

const AnatomyCanvas = dynamic(() => import("@/components/anatomy/AnatomyCanvas"), { ssr: false, loading: () => <div className="h-full w-full bg-ink-950" /> });

type Tab = "play" | "progress" | "achievements";
type Screen = { at: "hub" } | { at: "intro" } | { at: "run" } | { at: "result"; id: string; fresh: boolean };

/** Names the challenge and how it is played, then hands over. Click or any key skips it. */
function Intro({ run, onDone }: { run: Run; onDone: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDone, prefersReducedMotion() ? 900 : 2400);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Tab") return;
      e.preventDefault();
      onDone();
    };
    window.addEventListener("keydown", key);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", key);
    };
  }, [onDone]);
  return (
    <motion.button
      type="button"
      onClick={onDone}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: duration.base } }}
      className="absolute inset-0 z-10 flex flex-col items-start justify-center gap-4 bg-gradient-to-r from-ink-950 via-ink-950/85 to-ink-950/30 px-6 text-left sm:px-16"
    >
      <TextDecode text={run.mode === "daily" ? run.day : levelLabel(run.difficulty)} className="text-[14px] text-accent" />
      <MaskReveal as="h1" text={runTitle(run)} delay={0.15} step={0.09} className="max-w-[16ch] font-display text-[44px] font-light leading-[1.05] text-medical sm:text-[68px]" />
      <motion.span initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.75, duration: duration.slow, ease: ease.out }} className="max-w-[46ch] text-[15px] leading-relaxed text-slate-300">
        {MODES[run.mode].about}
      </motion.span>
      <motion.span aria-hidden initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: prefersReducedMotion() ? 0 : 2.2, ease: "linear" }} className="mt-2 h-px w-56 origin-left bg-accent/70" />
      <span className="text-[12.5px] text-slate-500">Click or press a key to begin now</span>
    </motion.button>
  );
}

export function Arena() {
  useEffect(loadArena, []);
  const ready = useArenaStore((s) => s.ready);
  const run = useArenaStore((s) => s.run);
  const attempts = useArenaStore((s) => s.attempts);
  const [tab, setTab] = useState<Tab>("play");
  const [screen, setScreen] = useState<Screen>({ at: "hub" });
  const [preview, setPreview] = useState<string[]>(() => ["lung", "heart", "kidney", "femur"].flatMap(membersOfBase));
  const wide = useWide();
  const body = useBody();
  const scroller = useRef<HTMLDivElement>(null);

  const playing = (screen.at === "run" || screen.at === "intro") && run ? run : null;
  const attempt = screen.at === "result" ? attempts.find((a) => a.id === screen.id) : undefined;
  const q = playing && screen.at === "run" ? questionAt(playing) : null;
  const isAnswered = !!playing && answered(playing);
  const view = useMemo<StageView>(() => (q ? { q, answered: isAnswered } : { highlight: screen.at === "hub" && tab === "play" ? preview : [] }), [q, isAnswered, screen.at, tab, preview]);
  // On a phone the body is loaded only for questions that need it.
  const stage = wide === true || (wide === false && !!q && is3D(q));
  useArenaStage(view, stage);

  const key = screen.at === "result" ? screen.id : screen.at === "hub" ? tab : `${screen.at}-${run?.at}`;
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [key]);

  const start = useCallback((s: Setup) => {
    if (useArenaStore.getState().start(s)) setScreen({ at: "intro" });
  }, []);
  // ?topic=organ:heart (from another world) opens a practice round on that structure, once.
  useEffect(() => {
    if (!ready) return;
    const url = new URL(window.location.href);
    const topic = getTopic(url.searchParams.get("topic"));
    if (!topic) return;
    url.searchParams.delete("topic");
    window.history.replaceState(window.history.state, "", url.pathname + url.search);
    void (async () => {
      const unfinished = useArenaStore.getState().run;
      // Already practising this structure: carry on where the student was.
      if (unfinished?.mode === "focus" && getQuestion(unfinished.ids[0])?.topic === topic.key) return setScreen({ at: "run" });
      if (unfinished && !(await confirmAction({ title: `Practise ${topic.title}?`, body: `Your unfinished ${runTitle(unfinished)} will end. XP from its answers stays.`, confirm: "Start practising", cancel: "Keep the unfinished one" }))) return;
      if (useArenaStore.getState().start({ mode: "focus", difficulty: null, topic: topic.key })) setScreen({ at: "intro" });
      else toast(`The Arena has no questions about ${topic.title.toLowerCase()} yet.`);
    })();
  }, [ready]);
  const begin = useCallback(() => setScreen({ at: "run" }), []);
  const hub = useCallback(() => setScreen({ at: "hub" }), []);
  const finish = useCallback(() => {
    const id = useArenaStore.getState().finish();
    setScreen(id ? { at: "result", id, fresh: true } : { at: "hub" });
  }, []);
  const open = useCallback((id: string) => setScreen({ at: "result", id, fresh: false }), []);

  return (
    <div className="flex h-dvh flex-col bg-ink-950">
      <TopNav />
      <main className="relative flex min-h-0 flex-1 flex-col lg:flex-row-reverse">
        {stage && (
          <div className="relative h-[42%] shrink-0 border-b border-line lg:h-auto lg:min-w-0 lg:flex-1 lg:border-b-0">
            <ErrorBoundary
              fallback={() => {
                // No 3D graphics here at all: say so, and let 3D questions be skipped.
                queueMicrotask(() => useAnatomyStore.getState().model.status !== "error" && useAnatomyStore.getState().setModel({ status: "error", error: "3D graphics are not available in this browser." }));
                return null;
              }}
            >
              <AnatomyCanvas />
            </ErrorBoundary>
            <ModelStatusOverlay />
            {body === "failed" && <p className="absolute inset-x-4 top-4 rounded-control border border-warning/30 bg-warning-surface/90 px-3 py-2 text-[12.5px] text-amber-100">These are placeholder shapes, not anatomy. Questions on the 3D body can be skipped until the real model loads.</p>}
            <ModelCredit className="absolute bottom-2 right-3 hidden max-w-[70%] text-right lg:block" />
          </div>
        )}
        <div ref={scroller} className="thin-scroll relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden bg-ink-950 lg:w-[520px] lg:flex-none lg:border-r lg:border-line xl:w-[560px]">
          {attempt ? (
            <ResultView key={attempt.id} attempt={attempt} fresh={screen.at === "result" && screen.fresh} onStart={start} onBack={hub} />
          ) : playing ? (
            screen.at === "run" && <RunView key={playing.id} run={playing} body={body} onLeave={hub} onFinish={finish} />
          ) : (
            <div className="p-4 sm:p-6">
              <h1 className="font-display text-[34px] font-light leading-tight text-medical">
                <MaskReveal text="Challenge Arena" />
              </h1>
              <p className="measure mt-1.5 text-[14px] leading-relaxed text-slate-300">Put what you know to work on the body itself.</p>
              <Pills
                kind="tabs"
                panelId="hx-arena-panel"
                label="Arena sections"
                value={tab}
                onChange={setTab}
                className="my-6"
                items={[
                  { key: "play", label: "Play" },
                  { key: "progress", label: "Progress" },
                  { key: "achievements", label: "Achievements" },
                ]}
              />
              <div id="hx-arena-panel" role="tabpanel" aria-label={tab}>
                <SkeletonHandoff loading={!ready} rows={5}>
                  {tab === "play" ? (
                    <Hub onStart={start} onResume={begin} onPreview={setPreview} onOpenAttempt={open} />
                  ) : tab === "progress" ? (
                    <ProgressView onOpenAttempt={open} onStart={start} />
                  ) : (
                    <Achievements />
                  )}
                </SkeletonHandoff>
              </div>
            </div>
          )}
        </div>
        <AnimatePresence>{screen.at === "intro" && run && <Intro key="intro" run={run} onDone={begin} />}</AnimatePresence>
      </main>
    </div>
  );
}

function Achievements() {
  const record = useArenaStore();
  return <BadgeList record={record} />;
}
