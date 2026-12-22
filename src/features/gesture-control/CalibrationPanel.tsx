"use client";

import { useEffect, useRef, useState } from "react";
import { Crosshair } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { calibrate, MIN_SAMPLES, type HandSample } from "./calibration";
import { gestureSample, useGestureStore } from "./gestureStore";

const STEPS = [
  { title: "Hold up an open hand", how: "Face your palm to the camera with the fingers spread." },
  { title: "Pinch and hold", how: "Touch your thumb and index finger together." },
  { title: "Sweep your open hand", how: "Move it left and right as far as is comfortable." },
] as const;
/** Time to get into each pose, then time it is measured for. */
const READY_MS = 1200;
const MEASURE_MS = 2200;

/** Three short poses that fit the pinch and turning settings to the student's own hand. */
export function CalibrationPanel() {
  const calibrating = useGestureStore((s) => s.calibrating);
  const hands = useGestureStore((s) => s.hands);
  const { setCalibrating, updateSettings } = useGestureStore.getState();
  const [step, setStep] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const taken = useRef<HandSample[][]>([]);

  useEffect(() => {
    if (!calibrating) return;
    const begin = setTimeout(() => gestureSample.clear(), READY_MS);
    const end = setTimeout(() => {
      const samples = gestureSample.list;
      if (samples.length < MIN_SAMPLES) {
        setNote("Your hand was not in view long enough. Nothing was changed.");
        return setCalibrating(false);
      }
      taken.current[step] = samples;
      if (step < STEPS.length - 1) return setStep(step + 1);
      const fit = calibrate(taken.current[0], taken.current[1], taken.current[2]);
      if (fit) updateSettings(fit);
      setNote(fit ? "Fitted to your hand. You can still adjust the sliders below." : "The open hand and the pinch looked too alike. Try again with more light, or closer to the camera.");
      setCalibrating(false);
    }, READY_MS + MEASURE_MS);
    return () => {
      clearTimeout(begin);
      clearTimeout(end);
    };
  }, [calibrating, step, setCalibrating, updateSettings]);

  return (
    <div className="mt-3 border-t border-line pt-2.5">
      <p className="section-label mb-2">Calibration</p>
      {calibrating ? (
        <div role="status">
          <p className="text-[13px] text-slate-50">
            {step + 1} of {STEPS.length}. {STEPS[step].title}
          </p>
          <p className="mt-0.5 text-[12px] text-slate-400">{hands ? STEPS[step].how : "Hold your hand where the camera can see it."}</p>
          <div aria-hidden className="mt-2 h-[3px] overflow-hidden rounded-full bg-white/10">
            <div key={step} className="hx-fill h-full bg-accent-strong" style={{ animationDuration: `${READY_MS + MEASURE_MS}ms` }} />
          </div>
          <button type="button" onClick={() => setCalibrating(false)} className="mt-2 text-[12px] text-slate-400 underline underline-offset-2 hover:text-slate-100">
            Cancel
          </button>
        </div>
      ) : (
        <>
          <Button
            size="sm"
            full
            icon={Crosshair}
            onClick={() => {
              taken.current = [];
              setNote(null);
              setStep(0);
              setCalibrating(true);
            }}
          >
            Calibrate to my hand
          </Button>
          <p role="status" className="mt-1.5 text-[12px] leading-snug text-slate-400">
            {note ?? "Three short poses, about ten seconds."}
          </p>
        </>
      )}
    </div>
  );
}
