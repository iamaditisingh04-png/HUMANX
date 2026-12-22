"use client";

import { track } from "@/features/progress/recorder";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/feedback";
import { CheckDraw } from "@/components/ui/motion/numbers";
import { QuestionCard, type CheckQuestion } from "@/components/ui/QuestionCard";
import { toast } from "@/components/ui/toast";
import { TourPanel } from "@/components/ui/TourPanel";
import { DISEASE_PROFILES, inSentence, type DiseaseProfile } from "@/data/diseaseProfiles";
import { ORGANS } from "@/data/organs";
import { PATHOLOGY } from "@/data/pathology";
import { useAnatomyStore } from "@/lib/store";
import { useLabStore, type Comparison, type LabView } from "../labStore";
import { changeQuestion } from "../questions";
import { SPECS } from "../simulation/specs";

interface Step {
  chapter: string;
  title: string;
  text: string[];
  view: LabView;
  mode?: Comparison;
  stage?: number;
  /** Structures to highlight and frame on the body. */
  organs?: string[];
  /** Label in the drawing to move in on. */
  annotation?: string;
  question?: CheckQuestion;
}

/** The label that best illustrates each mechanism stage, by simulation. */
const LOOK_AT: Record<string, (string | undefined)[]> = {
  artery: [undefined, "plaque", "lumen", "clot"],
  airway: [undefined, "lining", "muscle", "mucus"],
  alveoli: [undefined, "wall", "fluid", "capillary"],
  lobule: ["cells", "scar", undefined, "portal"],
  stone: ["crystals", undefined, "stone", "pelvis"],
};

/** Conditions with a guided tour: those whose mechanism can be shown, not only told. */
export const TOURS = DISEASE_PROFILES.filter((d) => PATHOLOGY[d.id].simulation);

function buildTour(d: DiseaseProfile, loadedIds: string[]): Step[] {
  const p = PATHOLOGY[d.id];
  const sim = p.simulation!;
  const name = inSentence(d.name);
  const all = d.affected.map((a) => a.id).filter((id) => loadedIds.includes(id));
  const primary = d.affected.filter((a) => a.role === "primary" && loadedIds.includes(a.id));
  // Coronary artery disease has three stages; line them up with the artery's last three labels.
  const looks = d.id === "coronary_artery_disease" ? LOOK_AT.artery.slice(1) : LOOK_AT[sim];
  return [
    {
      chapter: "Objective",
      title: "What you will learn",
      text: [`By the end you can name the structures affected by ${name}, describe its ${p.stages.length} main stages, and tell healthy from changed tissue.`],
      view: "body",
      mode: "healthy",
    },
    { chapter: "Introduction", title: d.name, text: [p.overview], view: "body", mode: "affected", organs: all },
    ...primary
      .filter((a, i) => primary.findIndex((b) => b.note === a.note) === i)
      .map((a): Step => ({
        chapter: "Structures",
        title: ORGANS[a.id].name.replace(/^(Left|Right) | \((Left|Right)\)/, ""),
        text: [a.note, d.modelNote],
        view: "body",
        mode: "affected",
        organs: primary.filter((b) => b.note === a.note).map((b) => b.id),
      })),
    { chapter: "Healthy tissue", title: SPECS[sim].title, text: [d.healthy, SPECS[sim].describes], view: "mechanism", mode: "healthy" },
    ...p.stages.map((s, i): Step => ({ chapter: `Mechanism, stage ${i + 1} of ${p.stages.length}`, title: s.title, text: [s.text], view: "mechanism", mode: "affected", stage: s.at, annotation: looks[i] })),
    { chapter: "Compare", title: "Healthy beside changed", text: [d.changes.join(" "), "Both drawings use the same simplified model."], view: "mechanism", mode: "compare", stage: 0.85 },
    { chapter: "Knowledge check", title: "Check your understanding", text: [], view: "mechanism", mode: "affected", stage: 0.85, question: changeQuestion(d) },
    { chapter: "Complete", title: "Tour complete", text: [`Link to another system: ${p.connection}`, "To go further, investigate this condition yourself or read its sources under Learn."], view: "body", mode: "affected", organs: all },
  ];
}

export function PathologyTour({ profile, onChoose }: { profile: DiseaseProfile | null; onChoose: (id: string) => void }) {
  const [step, setStep] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const loadedIds = useAnatomyStore((s) => s.loadedIds);
  const done = useLabStore((s) => s.progress.tours);
  const available = !!profile && TOURS.some((t) => t.id === profile.id);
  const steps = useMemo(() => (available && loadedIds.length ? buildTour(profile, loadedIds) : []), [available, profile, loadedIds]);
  const current = step === null ? undefined : steps[step];

  /** Puts the real lab into the state the step describes. */
  const stage = useCallback((s: Step) => {
    const lab = useLabStore.getState();
    lab.setPlaying(false);
    lab.setView(s.view);
    if (s.stage !== undefined) lab.setStage(s.stage);
    lab.setMode(s.mode ?? "affected");
    lab.annotate(s.annotation ?? null);
    lab.setFocus(s.view === "body" ? (s.organs ?? null) : null);
    useAnatomyStore.getState().select(null);
  }, []);

  useEffect(() => {
    if (current) stage(current);
  }, [current, stage]);
  useEffect(() => () => useLabStore.getState().setFocus(null), []);

  const leave = () => {
    setStep(null);
    setPaused(false);
    const lab = useLabStore.getState();
    lab.setFocus(null);
    lab.openCondition();
  };

  if (current && profile && step !== null)
    return (
      <div className="px-4 pb-6 pt-3">
        <TourPanel
          title={profile.name}
          chapter={current.chapter}
          steps={steps.map((s) => s.title)}
          index={step}
          paused={paused}
          pausedNote="Paused. Turn the model, move the slider or open labels, then resume to return to this step."
          onStep={(i) => {
            setStep(i);
            setPaused(false);
          }}
          onPause={(p) => {
            setPaused(p);
            if (!p) stage(current);
          }}
          onExit={leave}
          onFinish={() => {
            useLabStore.getState().finishTour(profile.id);
            track({ kind: "pathology_tour_completed", ref: profile.id, world: "pathology" });
            toast(`Tour complete: ${profile.name}`);
            leave();
          }}
        >
          {current.text.map((t) => (
            <p key={t}>{t}</p>
          ))}
          {current.question && <QuestionCard question={current.question} />}
        </TourPanel>
        {current.view === "mechanism" && <p className="mt-3 text-[12px] leading-snug text-slate-500">The drawing is an educational simulation, not a scan or a pathological specimen.</p>}
      </div>
    );

  return (
    <div className="px-4 pb-6 pt-2">
      {available ? (
        <EmptyState
          icon={Compass}
          title={`Guided tour: ${profile.name}`}
          action={
            <Button variant="primary" icon={Compass} onClick={() => setStep(0)} disabledReason={loadedIds.length ? undefined : "Available when the 3D model has loaded."}>
              {done.includes(profile.id) ? "Take the tour again" : "Start the tour"}
            </Button>
          }
        >
          {steps.length || "Several"} short steps. The body, the drawing and the explanation move together, and it ends with a question. You can pause and explore at any point.
        </EmptyState>
      ) : (
        <EmptyState icon={Compass} title={profile ? `No guided tour for ${inSentence(profile.name)} yet` : "Choose a guided tour"}>
          {profile ? "Tours exist where the mechanism can be shown as a simulation. Investigate works for every condition, or pick one of these:" : "Each tour links the body, a mechanism simulation and a short check."}
        </EmptyState>
      )}
      <ul className="mt-3 flex flex-col border-t border-line">
        {TOURS.filter((t) => t.id !== profile?.id).map((t) => (
          <li key={t.id} className="border-b border-line">
            <button type="button" onClick={() => onChoose(t.id)} className="flex min-h-11 w-full items-center justify-between gap-3 text-left text-[13.5px] text-slate-300 transition-colors hover:text-accent">
              {t.name}
              {done.includes(t.id) && (
                <span className="flex items-center gap-1.5 text-[12px] text-slate-400">
                  <CheckDraw size={13} /> Completed
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
