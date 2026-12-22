"use client";

import { track } from "@/features/progress/recorder";
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Microscope, RotateCcw, Trophy } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState, StepProgress } from "@/components/ui/feedback";
import { CheckDraw, Odometer } from "@/components/ui/motion/numbers";
import { Pills } from "@/components/ui/Pills";
import { QuestionCard } from "@/components/ui/QuestionCard";
import { toast } from "@/components/ui/toast";
import { DISEASE_PROFILES, inSentence, type DiseaseProfile } from "@/data/diseaseProfiles";
import { ORGANS } from "@/data/organs";
import { PATHOLOGY } from "@/data/pathology";
import { useAnatomyStore } from "@/lib/store";
import { useLabStore, type Comparison } from "../labStore";
import { buildQuestion, systemQuestion, type ChallengeQuestion } from "../questions";
import { OrderCard } from "./OrderCard";

const STEPS = ["Choose a condition", "Identify the system", "Explore the organs", "Follow the mechanism", "Compare healthy and changed", "Check what you learned"];

const base = (id: string) => id.replace(/_(left|right)$/, "");
const plain = (id: string) => ORGANS[id]?.name.replace(/^(Left|Right) | \((Left|Right)\)/, "") ?? id;

function Organs({ profile, seen, onSeen }: { profile: DiseaseProfile; seen: string[]; onSeen: (id: string) => void }) {
  const loadedIds = useAnatomyStore((s) => s.loadedIds);
  const selectedId = useAnatomyStore((s) => s.selectedId);
  useEffect(
    () =>
      useAnatomyStore.subscribe((s, p) => {
        if (s.selectedId && s.selectedId !== p.selectedId) onSeen(base(s.selectedId));
      }),
    [onSeen],
  );
  const unique = profile.affected.filter((a, i, all) => all.findIndex((b) => base(b.id) === base(a.id)) === i);
  return (
    <>
      <p className="text-[13.5px] leading-relaxed text-slate-200">Open each structure, from this list or by clicking it on the body, to see how it is involved.</p>
      <ul className="mt-3 flex flex-col gap-2">
        {unique.map((a) => {
          const here = loadedIds.includes(a.id);
          const done = seen.includes(base(a.id));
          const open = !!selectedId && base(selectedId) === base(a.id);
          return (
            <li key={a.id}>
              <button
                type="button"
                disabled={!here}
                aria-expanded={open || done}
                onClick={() => {
                  const s = useAnatomyStore.getState();
                  onSeen(base(a.id));
                  s.select(a.id);
                  s.sendCamera({ type: "focus", organId: a.id });
                }}
                className={`w-full rounded-control border px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${open ? "border-accent-strong/60 bg-accent-soft" : "border-line hover:border-line-strong"}`}
              >
                <span className="flex items-center justify-between gap-2 text-[13.5px] text-slate-100">
                  {plain(a.id)}
                  {done ? <CheckDraw size={14} label="Explored" /> : <span className="text-[12px] text-slate-500">{here ? "Open" : "Not in this model"}</span>}
                </span>
                {(open || done || !here) && <span className="mt-1 block text-[13px] leading-snug text-slate-300">{a.note}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/**
 * Investigation mode: six steps from choosing a condition to a short assessment.
 * A step counts as done only when its activity happened (organs opened, stages read, views compared).
 */
export function Investigate({ profile, onChoose }: { profile: DiseaseProfile | null; onChoose: (id: string) => void }) {
  const best = useLabStore((s) => (profile ? s.progress.investigated[profile.id] : undefined));
  const loadedIds = useAnatomyStore((s) => s.loadedIds);
  const mode = useLabStore((s) => s.mode);
  const [step, setStep] = useState(1);
  const [systemDone, setSystemDone] = useState(false);
  const [organs, setOrgans] = useState<string[]>([]);
  const [stagesRead, setStagesRead] = useState(0);
  const [views, setViews] = useState<Comparison[]>([]);
  const [quiz, setQuiz] = useState<ChallengeQuestion[]>([]);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [at, setAt] = useState(0);
  const [run, setRun] = useState(0);

  const system = useMemo(() => (profile ? systemQuestion(profile) : null), [profile]);
  const pathology = profile ? PATHOLOGY[profile.id] : null;
  const sim = pathology?.simulation ?? null;
  const present = profile ? [...new Set(profile.affected.filter((a) => loadedIds.includes(a.id)).map((a) => base(a.id)))] : [];
  const finished = quiz.length > 0 && at >= quiz.length;

  const see = useMemo(() => (id: string) => setOrgans((o) => (o.includes(id) ? o : [...o, id])), []);

  // Each step puts the lab into the matching view.
  useEffect(() => {
    if (!profile || !pathology) return;
    const lab = useLabStore.getState();
    lab.setQuiz(false);
    if (step === 1 || step === 2) lab.setView("body");
    if (step === 2) lab.setMode("affected");
    if (step === 3) {
      lab.setView(sim ? "mechanism" : "body");
      lab.setMode("affected");
      lab.setStage(pathology.stages[0].at);
      setStagesRead((n) => Math.max(n, 1));
    }
    if (step === 4) {
      lab.setView(sim ? "mechanism" : "body");
      lab.setMode("healthy");
      lab.setStage(sim ? 0.8 : 0.6);
      lab.setMode("healthy");
    }
    return () => useLabStore.getState().setQuiz(false);
  }, [step, profile, pathology, sim, run]);

  useEffect(() => {
    if (step === 4) setViews((v) => (v.includes(mode) ? v : [...v, mode]));
  }, [step, mode]);

  // Assessment questions: the picture question needs the drawing unlabelled, "find" needs the body.
  const question = step === 5 ? quiz[at] : undefined;
  useEffect(() => {
    if (!question) return;
    const lab = useLabStore.getState();
    const scene = question.kind !== "order" ? question.scene : undefined;
    lab.setView(scene ? "mechanism" : "body");
    if (scene) {
      lab.setStage(0.8);
      lab.setMode(scene);
    }
    lab.setQuiz(!!scene);
  }, [question]);

  if (!profile || !pathology || !system)
    return (
      <div className="px-4 pb-6 pt-3">
        <Frame step={0} />
        <EmptyState icon={Microscope} title="Choose a condition to investigate">
          You will identify its system, open the organs involved, follow how it develops, compare healthy with changed tissue, then take a short check.
        </EmptyState>
        <div className="flex flex-wrap gap-1.5">
          {DISEASE_PROFILES.map((d) => (
            <Button key={d.id} size="sm" onClick={() => onChoose(d.id)}>
              {d.name}
            </Button>
          ))}
        </div>
      </div>
    );

  const compared = views.includes("compare") || (views.includes("healthy") && views.includes("affected"));
  const missing: Record<number, string | undefined> = {
    1: systemDone ? undefined : "Answer the question to continue.",
    2: present.every((id) => organs.includes(id)) ? undefined : `${present.filter((id) => !organs.includes(id)).length} still to open.`,
    3: stagesRead >= pathology.stages.length ? undefined : "Read every stage to continue.",
    4: compared ? undefined : "Look at both healthy and changed to continue.",
  };
  const stage = Math.max(0, stagesRead - 1);
  const score = answers.filter(Boolean).length;

  const start = () => {
    setQuiz([
      buildQuestion("change", profile, loadedIds),
      buildQuestion("normal", profile, loadedIds),
      ...(profile.id === "inflammatory_bowel_disease" ? [] : [buildQuestion("order", profile, loadedIds)]),
    ]);
    setAnswers([]);
    setAt(0);
    setStep(5);
  };
  const answer = (ok: boolean) => {
    useLabStore.getState().setQuiz(false); // names and numbers come back with the explanation
    setAnswers((a) => [...a, ok]);
    track({ kind: "answered", ref: `pathology:investigate:${profile.id}:${at}`, correct: ok, world: "pathology" });
  };
  const next = () => {
    if (at + 1 >= quiz.length) {
      useLabStore.getState().setQuiz(false);
      useLabStore.getState().finishInvestigation(profile.id, score / quiz.length);
      track({ kind: "investigation_completed", ref: profile.id, score: score / quiz.length, world: "pathology" });
      toast(`Investigation complete: ${profile.name}`);
    }
    setAt(at + 1);
  };

  return (
    <div className="px-4 pb-6 pt-3">
      <Frame step={finished ? 5 : step} />
      <h2 className="mt-3 font-display text-[22px] leading-snug text-medical">{finished ? "Investigation complete" : STEPS[step]}</h2>
      <p className="mb-3 text-[12.5px] text-slate-400">{profile.name}</p>

      {step === 1 && <QuestionCard key={`${profile.id}-${run}`} question={system} onAnswer={() => setSystemDone(true)} />}

      {step === 2 && <Organs profile={profile} seen={organs} onSeen={see} />}

      {step === 3 && (
        <>
          <p className="text-[12.5px] tabular-nums text-slate-400">
            Stage {stage + 1} of {pathology.stages.length}
          </p>
          <p className="mt-1 text-[15px] font-medium text-slate-50">{pathology.stages[stage].title}</p>
          <p className="measure mt-1 text-[13.5px] leading-relaxed text-slate-200">{pathology.stages[stage].text}</p>
          {!sim && <p className="mt-2 text-[12.5px] text-slate-500">There is no drawing of this mechanism yet. The body shows where it happens.</p>}
          {stagesRead < pathology.stages.length && (
            <div className="mt-3">
              <Button
                size="sm"
                onClick={() => {
                  setStagesRead(stagesRead + 1);
                  useLabStore.getState().setStage(pathology.stages[stagesRead].at);
                }}
              >
                Show the next stage
              </Button>
            </div>
          )}
        </>
      )}

      {step === 4 && (
        <>
          <Pills
            label="Compare"
            value={mode}
            onChange={(m) => useLabStore.getState().setMode(m)}
            items={[
              { key: "healthy" as Comparison, label: "Healthy" },
              { key: "affected" as Comparison, label: "Changed" },
              ...(sim ? [{ key: "compare" as Comparison, label: "Side by side" }] : []),
            ]}
          />
          <div className="mt-3 flex flex-col gap-3 text-[13.5px] leading-relaxed">
            {mode !== "affected" && (
              <p className="text-slate-200">
                <b className="font-medium text-emerald-200">Healthy.</b> {profile.healthy}
              </p>
            )}
            {mode !== "healthy" && (
              <div className="text-slate-200">
                <b className="font-medium text-amber-200">Changed.</b>
                <ul className="mt-1 flex list-disc flex-col gap-1 pl-4 marker:text-slate-500">
                  {profile.changes.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </>
      )}

      {question &&
        (question.kind === "order" ? (
          <OrderCard
            key={`${run}-${at}`}
            diseaseId={profile.id}
            prompt={`Put the stages of ${inSentence(profile.name)} in order.`}
            titles={question.titles}
            shuffled={question.shuffled}
            onAnswer={answer}
            onNext={next}
            nextLabel={at + 1 === quiz.length ? "See my result" : undefined}
          />
        ) : (
          <QuestionCard key={`${run}-${at}`} question={question.check} onAnswer={answer} onNext={next} nextLabel={at + 1 === quiz.length ? "See my result" : undefined} />
        ))}

      {finished && (
        <div className="rounded-card border border-line bg-ink-850/60 p-4">
          <p className="flex items-center gap-2 text-[13px] text-slate-300">
            <Trophy size={15} aria-hidden className="text-accent-strong" /> Assessment
          </p>
          <p className="mt-2 font-display text-[30px] text-medical">
            <Odometer value={score} suffix={` of ${quiz.length}`} />
          </p>
          <p className="mt-1 text-[13px] text-slate-400">Best so far: {Math.round((best ?? 0) * 100)}%. Saved on this device only.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              size="sm"
              icon={RotateCcw}
              onClick={() => {
                setRun(run + 1);
                start();
              }}
            >
              Retake the check
            </Button>
            <Button size="sm" variant="primary" iconEnd={ChevronRight} onClick={() => useLabStore.getState().setPanel("challenge")}>
              Try challenges
            </Button>
          </div>
        </div>
      )}

      {step < 5 && (
        <div className="mt-5 flex items-start gap-2 border-t border-line pt-4">
          <Button icon={ChevronLeft} disabled={step === 1} onClick={() => setStep(step - 1)} aria-label="Previous step">
            Back
          </Button>
          <div className="min-w-0 flex-1">
            <Button variant="primary" full iconEnd={ChevronRight} disabledReason={missing[step]} onClick={step === 4 ? start : () => setStep(step + 1)}>
              {step === 4 ? "Start the check" : "Continue"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function Frame({ step }: { step: number }) {
  return (
    <div>
      <div className="flex justify-between text-[12px] text-slate-400">
        <p>Investigation</p>
        <p className="tabular-nums">
          {step + 1} of {STEPS.length}
        </p>
      </div>
      <StepProgress steps={STEPS} current={step} label="Investigation progress" />
    </div>
  );
}
