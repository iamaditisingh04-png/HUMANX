"use client";

import { useEffect, useMemo, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Compass, Pause, Play, Volume2, VolumeX, X } from "lucide-react";
import { useAnatomyStore } from "@/lib/store";
import { TOUR_STEPS, type TourStep } from "./tourSteps";
import { useGuideStore, type GuideLevel } from "./guideStore";

const speechSupported = () => typeof window !== "undefined" && "speechSynthesis" in window;

/** Reading time for auto-advance when narration is off (~170 wpm, 5–20 s). */
const readingMs = (text: string) => Math.min(20000, Math.max(5000, (text.split(/\s+/).length / 170) * 60000 + 1500));

/**
 * Step-by-step guided tour in the explorer. Each step drives the shared store — layer,
 * highlight, selection (inspector) and a camera "frame" command — so text, 3D view and
 * inspector always describe the same structure.
 */
export function TourGuide() {
  const loadedIds = useAnatomyStore((s) => s.loadedIds);
  const active = useGuideStore((s) => s.active);
  const stepIndex = useGuideStore((s) => s.step);
  const playing = useGuideStore((s) => s.playing);
  const level = useGuideStore((s) => s.level);
  const speech = useGuideStore((s) => s.speech);
  const { start, exit, goTo, setPlaying, setLevel, setSpeech } = useGuideStore.getState();

  // Only steps whose structures exist in the loaded model (whole-body steps always qualify).
  const steps = useMemo(
    () => TOUR_STEPS.filter((s) => !s.focus.length || s.focus.some((id) => loadedIds.includes(id))),
    [loadedIds],
  );
  const step: TourStep | undefined = steps[stepIndex];
  const text = step ? step[level] : "";
  const expectedSelection = useRef<string | null>(null);

  // Apply the step to the scene: layer, highlight, inspector selection, camera.
  useEffect(() => {
    if (!active || !step) return;
    const s = useAnatomyStore.getState();
    const focus = step.focus.filter((id) => loadedIds.includes(id));
    const selected = step.select === null ? null : (step.select ?? focus[0] ?? null);
    expectedSelection.current = selected;
    s.isolate(null);
    s.setLayerMode(step.layer);
    s.setHighlight(focus);
    s.select(selected);
    s.sendCamera({ type: "frame", organIds: focus.length ? focus : loadedIds, direction: step.direction, zoom: step.zoom });
  }, [active, step, loadedIds]);

  // Narration and auto-advance.
  useEffect(() => {
    if (!active || !step) return;
    const synth = speechSupported() ? window.speechSynthesis : null;
    synth?.cancel();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const next = () => {
      if (!useGuideStore.getState().playing) return;
      if (stepIndex < steps.length - 1) goTo(stepIndex + 1);
      else setPlaying(false);
    };
    if (!playing) return () => synth?.cancel(); // paused: silent, no auto-advance
    if (speech && synth) {
      const u = new SpeechSynthesisUtterance(`${step.title}. ${text}`);
      u.rate = 1;
      u.onend = () => (timer = setTimeout(next, 900));
      synth.speak(u);
    } else {
      timer = setTimeout(next, readingMs(text));
    }
    return () => {
      clearTimeout(timer);
      synth?.cancel();
    };
  }, [active, step, stepIndex, steps.length, text, speech, playing, goTo, setPlaying]);

  // The user picking a different structure pauses the tour (they are exploring).
  useEffect(
    () =>
      useAnatomyStore.subscribe((s, prev) => {
        if (!useGuideStore.getState().active || s.selectedId === prev.selectedId) return;
        if (s.selectedId !== expectedSelection.current) useGuideStore.getState().setPlaying(false);
      }),
    [],
  );

  // Keyboard: ← → steps, Esc exits.
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input, textarea")) return;
      const { step: i } = useGuideStore.getState();
      if (e.key === "ArrowRight" && i < steps.length - 1) goTo(i + 1);
      else if (e.key === "ArrowLeft" && i > 0) goTo(i - 1);
      else if (e.key === "Escape") leave();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, steps.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Stop narration if the explorer unmounts mid-tour.
  useEffect(() => () => {
    if (speechSupported()) window.speechSynthesis.cancel();
    useGuideStore.getState().exit();
  }, []);

  function leave() {
    if (speechSupported()) window.speechSynthesis.cancel();
    exit();
    const s = useAnatomyStore.getState();
    s.setHighlight([]);
    s.select(null);
    s.setLayerMode("translucent");
    s.sendCamera({ type: "reset" });
  }

  const begin = () => {
    useAnatomyStore.getState().resetVisibility();
    start();
  };

  return (
    <>
      {!active && (
        <button
          type="button"
          onClick={begin}
          disabled={!loadedIds.length}
          className="glass pointer-events-auto absolute right-4 top-4 flex h-8 items-center gap-2 rounded-[4px] px-3 text-[12px] text-slate-200 transition-colors hover:border-accent/50 hover:text-white disabled:opacity-40"
        >
          <Compass size={14} className="text-accent" /> Start guided tour
        </button>
      )}

      <AnimatePresence>
        {active && step && (
          <motion.section
            key="tour"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.2 }}
            aria-label="Guided tour"
            className="glass pointer-events-auto absolute bottom-20 left-4 w-[360px] max-w-[calc(100%-2rem)] rounded-[6px] shadow-[0_16px_40px_rgba(0,0,0,0.5)]"
          >
            {/* Progress */}
            <div className="flex gap-[3px] px-3 pt-3" aria-hidden>
              {steps.map((s, i) => (
                <button
                  key={i}
                  type="button"
                  tabIndex={-1}
                  onClick={() => goTo(i)}
                  title={s.title}
                  className={`h-[3px] flex-1 rounded-full transition-colors ${i < stepIndex ? "bg-accent/60" : i === stepIndex ? "bg-accent-strong" : "bg-white/10 hover:bg-white/25"}`}
                />
              ))}
            </div>

            <div className="flex items-center justify-between px-4 pt-3">
              <p className="section-label">
                {step.chapter} <span className="text-slate-600">· {stepIndex + 1}/{steps.length}</span>
              </p>
              <button type="button" onClick={leave} aria-label="Exit tour" className="text-slate-500 hover:text-slate-200">
                <X size={14} />
              </button>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={`${stepIndex}-${level}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="px-4 pb-3 pt-1.5"
                aria-live="polite"
              >
                <h2 className="font-display text-[19px] font-medium text-slate-50">{step.title}</h2>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-300">{text}</p>
              </motion.div>
            </AnimatePresence>

            <div className="flex items-center justify-between border-t border-line px-3 py-2">
              <div role="group" aria-label="Explanation level" className="flex rounded-[4px] border border-line p-0.5">
                {(["beginner", "advanced"] as GuideLevel[]).map((l) => (
                  <button
                    key={l}
                    type="button"
                    aria-pressed={level === l}
                    onClick={() => setLevel(l)}
                    className={`rounded-[3px] px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.12em] ${level === l ? "bg-accent-soft text-slate-100" : "text-slate-500 hover:text-slate-300"}`}
                  >
                    {l}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-0.5">
                {speechSupported() && (
                  <button
                    type="button"
                    onClick={() => setSpeech(!speech)}
                    aria-pressed={speech}
                    title={speech ? "Narration on" : "Narration off"}
                    className={`grid h-7 w-7 place-items-center rounded-[4px] ${speech ? "text-accent" : "text-slate-500 hover:text-slate-200"}`}
                  >
                    {speech ? <Volume2 size={14} /> : <VolumeX size={14} />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => goTo(stepIndex - 1)}
                  disabled={stepIndex === 0}
                  aria-label="Previous step"
                  className="grid h-7 w-7 place-items-center rounded-[4px] text-slate-400 hover:bg-white/5 hover:text-slate-100 disabled:opacity-30"
                >
                  <ChevronLeft size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setPlaying(!playing)}
                  aria-label={playing ? "Pause tour" : "Play tour"}
                  className="grid h-7 w-7 place-items-center rounded-[4px] bg-accent-soft text-slate-100 hover:bg-accent/25"
                >
                  {playing ? <Pause size={13} /> : <Play size={13} />}
                </button>
                <button
                  type="button"
                  onClick={() => goTo(stepIndex + 1)}
                  disabled={stepIndex >= steps.length - 1}
                  aria-label="Next step"
                  className="grid h-7 w-7 place-items-center rounded-[4px] text-slate-400 hover:bg-white/5 hover:text-slate-100 disabled:opacity-30"
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
