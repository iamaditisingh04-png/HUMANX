"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Compass, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Pills } from "@/components/ui/Pills";
import { QuestionCard } from "@/components/ui/QuestionCard";
import { toast } from "@/components/ui/toast";
import { TourPanel } from "@/components/ui/TourPanel";
import { ORGANS } from "@/data/organs";
import { useAnatomyStore } from "@/lib/store";
import { TOUR_STEPS, type TourStep } from "./tourSteps";
import { useGuideStore, type GuideLevel } from "./guideStore";

const speechSupported = () => typeof window !== "undefined" && "speechSynthesis" in window;

/** Reading time for auto-advance when narration is off (~170 wpm, 5–20 s). */
const readingMs = (text: string) => Math.min(20000, Math.max(5000, (text.split(/\s+/).length / 170) * 60000 + 1500));

/**
 * Step-by-step guided tour in the explorer. Each step drives the shared store (layer,
 * highlight, selection and a camera "frame" command), so text, 3D view and inspector always
 * describe the same structure. The controls are the shared <TourPanel/>.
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
  const steps = useMemo(() => TOUR_STEPS.filter((s) => !s.focus.length || s.focus.some((id) => loadedIds.includes(id))), [loadedIds]);
  const step: TourStep | undefined = steps[stepIndex];
  const text = step ? step[level] : "";
  const last = stepIndex === steps.length - 1;
  const expectedSelection = useRef<string | null>(null);

  /** Applies a step to the scene: layer, highlight, inspector selection, camera. */
  const stage = useCallback((st: TourStep) => {
    const s = useAnatomyStore.getState();
    const focus = st.focus.filter((id) => s.loadedIds.includes(id));
    const selected = st.question || st.select === null ? null : (st.select ?? focus[0] ?? null);
    expectedSelection.current = selected;
    s.isolate(null);
    s.setLayerMode(st.layer);
    s.setHighlight(st.question ? [] : focus);
    s.select(selected);
    s.sendCamera({ type: "frame", organIds: focus.length ? focus : s.loadedIds, direction: st.direction, zoom: st.zoom });
  }, []);

  useEffect(() => {
    if (active && step) stage(step);
  }, [active, step, stage]);

  // Narration and auto-advance. Knowledge checks wait for the learner.
  useEffect(() => {
    if (!active || !step) return;
    const synth = speechSupported() ? window.speechSynthesis : null;
    synth?.cancel();
    if (!playing) return () => synth?.cancel(); // paused: silent, no auto-advance
    let timer: ReturnType<typeof setTimeout> | undefined;
    const next = () => {
      if (useGuideStore.getState().playing && !step.question && !last) goTo(stepIndex + 1);
    };
    if (speech && synth) {
      const u = new SpeechSynthesisUtterance(`${step.title}. ${text}`);
      u.onend = () => (timer = setTimeout(next, 900));
      synth.speak(u);
    } else {
      timer = setTimeout(next, readingMs(text));
    }
    return () => {
      clearTimeout(timer);
      synth?.cancel();
    };
  }, [active, step, stepIndex, last, text, speech, playing, goTo]);

  // The user picking a different structure pauses the tour (they are exploring), except in a check.
  useEffect(
    () =>
      useAnatomyStore.subscribe((s, prev) => {
        const g = useGuideStore.getState();
        if (!g.active || s.selectedId === prev.selectedId || steps[g.step]?.question) return;
        if (s.selectedId !== expectedSelection.current) g.setPlaying(false);
      }),
    [steps],
  );

  // Stop narration if the explorer unmounts mid-tour.
  useEffect(
    () => () => {
      if (speechSupported()) window.speechSynthesis.cancel();
      useGuideStore.getState().exit();
    },
    [],
  );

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

  const related = step && !step.question && step.focus[0] ? (ORGANS[step.focus[0]]?.related ?? []).filter((id) => loadedIds.includes(id)).slice(0, 4) : [];

  return (
    <>
      {!active && (
        <div className="pointer-events-auto absolute right-4 top-4">
          <Button size="sm" icon={Compass} onClick={begin} disabled={!loadedIds.length} className="glass" data-tour-start>
            Start guided tour
          </Button>
        </div>
      )}

      <AnimatePresence>
        {active && step && (
          <motion.div
            key="tour"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.2 }}
            className="glass thin-scroll pointer-events-auto absolute bottom-20 left-4 max-h-[calc(100%-7rem)] w-[380px] max-w-[calc(100%-2rem)] overflow-y-auto rounded-card p-4 shadow-overlay"
          >
            <TourPanel
              title="The human body"
              chapter={step.chapter}
              steps={steps.map((s) => s.title)}
              index={stepIndex}
              paused={!playing}
              onStep={(i) => {
                goTo(i);
                setPlaying(true);
              }}
              onPause={(p) => {
                setPlaying(!p);
                if (!p) stage(step); // resuming brings the step's own view back
              }}
              onExit={leave}
              onFinish={() => {
                leave();
                toast("Tour complete. Pick any structure to keep exploring.");
              }}
              tools={
                speechSupported() && (
                  <Button size="sm" variant="ghost" icon={speech ? Volume2 : VolumeX} onClick={() => setSpeech(!speech)} aria-label={speech ? "Turn narration off" : "Turn narration on"}>
                    {speech ? "Voice on" : "Voice off"}
                  </Button>
                )
              }
            >
              {step.question ? (
                <QuestionCard key={stepIndex} question={step.question} />
              ) : (
                <>
                  <p aria-live="polite">{text}</p>
                  {related.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-[12px] text-slate-400">Related structures</p>
                      <div className="flex flex-wrap gap-1.5">
                        {related.map((id) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => {
                              const s = useAnatomyStore.getState();
                              setPlaying(false);
                              s.setHighlight([...step.focus, id]);
                              s.select(id);
                              s.sendCamera({ type: "frame", organIds: [...step.focus.filter((f) => loadedIds.includes(f)), id], direction: step.direction });
                            }}
                            className="h-8 rounded-control border border-line px-2.5 text-[12px] text-slate-300 transition-colors hover:border-accent/50 hover:text-slate-50"
                          >
                            {ORGANS[id].name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <Pills
                    label="Explanation level"
                    value={level}
                    onChange={(l: GuideLevel) => setLevel(l)}
                    items={[
                      { key: "beginner", label: "Beginner" },
                      { key: "advanced", label: "Advanced" },
                    ]}
                  />
                </>
              )}
            </TourPanel>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
