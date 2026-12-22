"use client";

import { track } from "@/features/progress/recorder";
import { useEffect, useRef, useState } from "react";
import { ChevronRight, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { confirmAction } from "@/components/ui/confirm";
import { StepProgress } from "@/components/ui/feedback";
import { CheckDraw, Odometer } from "@/components/ui/motion/numbers";
import { Pills } from "@/components/ui/Pills";
import { QuestionCard } from "@/components/ui/QuestionCard";
import { getProfile, inSentence, type DiseaseProfile } from "@/data/diseaseProfiles";
import { ORGANS } from "@/data/organs";
import { useAnatomyStore } from "@/lib/store";
import { useLabStore } from "../labStore";
import { buildRound, CHALLENGES, type ChallengeKind, type ChallengeQuestion } from "../questions";
import { OrderCard } from "./OrderCard";

const ROUND = 5;

/** Bones and muscles step aside so the organs can be reached; everything returns afterwards. */
function openBody() {
  const s = useAnatomyStore.getState();
  s.resetVisibility();
  s.setLayerMode("dissected");
  s.toggleSystem("skeletal");
  s.toggleSystem("muscular");
  s.setHighlight([]);
  const organs = s.loadedIds.filter((id) => ORGANS[id] && !["skeletal", "muscular", "integumentary"].includes(ORGANS[id].system) && id !== "skin");
  s.sendCamera({ type: "frame", organIds: organs, direction: [0.2, 0.05, 1], zoom: 1 });
}

export function Challenges({ profile, onShow }: { profile: DiseaseProfile | null; onShow: (id: string | null) => void }) {
  const [chosenScope, setScope] = useState<"all" | "one">(profile ? "one" : "all");
  const scope = profile ? chosenScope : "all";
  /** Drawing questions open other conditions; this is the one to return to. */
  const home = useRef<string | null>(null);
  const [round, setRound] = useState<ChallengeQuestion[]>([]);
  const [kinds, setKinds] = useState<ChallengeKind[]>([]);
  const [at, setAt] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const stats = useLabStore((s) => s.progress.challenges);
  const ready = useAnatomyStore((s) => s.loadedIds.length > 0);
  const onlyId = scope === "one" && profile ? profile.id : null;
  const question = round[at];
  const over = round.length > 0 && !question;
  const [drawing, setDrawing] = useState<string | null>(null);

  const begin = (next: ChallengeKind[]) => {
    home.current = profile?.id ?? null;
    setKinds(next);
    setRound(buildRound(next, onlyId, useAnatomyStore.getState().loadedIds));
    setResults([]);
    setAt(0);
  };

  // Put the lab into the state this question needs. A drawing question first opens its condition.
  useEffect(() => {
    if (!question) return;
    const lab = useLabStore.getState();
    const scene = question.kind !== "order" ? question.scene : undefined;
    lab.setFocus([]);
    if (scene) {
      onShow(question.diseaseId);
      setDrawing(question.diseaseId);
    } else {
      lab.setQuiz(false);
      lab.setView("body");
      if (question.kind === "organ") openBody();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question]);
  useEffect(() => {
    const scene = question && question.kind !== "order" ? question.scene : undefined;
    if (!scene || !drawing || profile?.id !== drawing) return;
    const lab = useLabStore.getState();
    lab.setView("mechanism");
    lab.setStage(0.8);
    lab.setMode(scene);
    lab.setQuiz(true);
  }, [question, drawing, profile?.id]);

  // Leaving a round or the panel gives the normal view back.
  const clean = () => {
    const lab = useLabStore.getState();
    lab.setQuiz(false);
    lab.setFocus(null);
    lab.openCondition();
    const s = useAnatomyStore.getState();
    s.resetVisibility();
    s.select(null);
  };
  useEffect(() => () => clean(), []);

  const finish = () => {
    clean();
    onShow(home.current);
  };
  const next = () => {
    useAnatomyStore.getState().resetVisibility();
    useAnatomyStore.getState().select(null);
    if (at + 1 >= round.length) finish();
    setAt(at + 1);
  };
  const record = (kind: ChallengeKind) => (ok: boolean) => {
    useLabStore.getState().recordAnswer(kind, ok);
    if (question) track({ kind: "answered", ref: `pathology:${kind}:${question.diseaseId}`, correct: ok, world: "pathology" });
    useLabStore.getState().setQuiz(false);
    setResults((r) => [...r, ok]);
  };

  if (question) {
    const name = getProfile(question.diseaseId)?.name ?? "";
    const last = at + 1 === round.length;
    return (
      <div className="px-4 pb-6 pt-3">
        <div className="flex items-center justify-between text-[12px] text-slate-400">
          <p>{CHALLENGES.find((c) => c.kind === question.kind)?.title}</p>
          <p className="tabular-nums">
            {at + 1} of {round.length}
          </p>
        </div>
        <StepProgress steps={round.map((q) => q.kind)} current={at} label="Round progress" />
        <div className="mt-3">
          {question.kind === "order" ? (
            <OrderCard
              key={at}
              diseaseId={question.diseaseId}
              prompt={`Put the stages of ${inSentence(name)} in order.`}
              titles={question.titles}
              shuffled={question.shuffled}
              onAnswer={record("order")}
              onNext={next}
              nextLabel={last ? "See my result" : undefined}
            />
          ) : (
            <QuestionCard key={at} question={question.check} onAnswer={record(question.kind)} onNext={next} nextLabel={last ? "See my result" : undefined} />
          )}
        </div>
        <div className="mt-4 border-t border-line pt-3">
          <Button
            size="sm"
            variant="ghost"
            icon={X}
            onClick={async () => {
              if (results.length && !(await confirmAction({ title: "Leave this round?", body: "Answers so far stay in your totals, but the round will not be finished.", confirm: "Leave round", cancel: "Keep going" }))) return;
              finish();
              setRound([]);
            }}
          >
            Leave round
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 pb-6 pt-4">
      {over && (
        <div className="mb-5 rounded-card border border-line bg-ink-850/60 p-4">
          <p className="text-[13px] text-slate-300">Round complete</p>
          <p className="mt-1 font-display text-[30px] text-medical">
            <Odometer value={results.filter(Boolean).length} suffix={` of ${results.length}`} />
          </p>
          <ul className="mt-2 flex flex-col gap-1.5 text-[13px] text-slate-300">
            {round.map((q, i) => (
              <li key={i} className="flex items-center gap-2">
                {results[i] ? <CheckDraw size={14} label="Correct" /> : <X size={14} aria-label="Missed" className="shrink-0 text-error" />}
                {CHALLENGES.find((c) => c.kind === q.kind)?.title}: {getProfile(q.diseaseId)?.name}
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="primary" icon={RotateCcw} onClick={() => begin(kinds)}>
              Play another round
            </Button>
          </div>
        </div>
      )}
      <h2 className="font-display text-[22px] leading-snug text-medical">Test yourself</h2>
      <p className="measure mt-1 text-[13px] leading-relaxed text-slate-400">Five questions a round, with the explanation after each answer. Your totals are kept on this device.</p>
      {profile && (
        <div className="mt-3">
          <Pills
            label="Questions about"
            value={scope}
            onChange={setScope}
            items={[
              { key: "one", label: profile.name.length > 22 ? "This condition" : profile.name },
              { key: "all", label: "All 16 conditions" },
            ]}
          />
        </div>
      )}
      <div className="mt-4">
        <Button variant="primary" full iconEnd={ChevronRight} onClick={() => begin(CHALLENGES.map((c) => c.kind))} disabledReason={ready ? undefined : "Available when the 3D model has loaded."}>
          Start a mixed round
        </Button>
      </div>
      <ul className="mt-4 flex flex-col border-t border-line">
        {CHALLENGES.map((c) => {
          const s = stats[c.kind];
          return (
            <li key={c.kind} className="border-b border-line">
              <button
                type="button"
                // Repeating one question type about one condition would repeat the same question.
                disabled={!ready || scope === "one"}
                onClick={() => begin(Array.from({ length: ROUND }, () => c.kind))}
                className="group flex min-h-14 w-full items-center justify-between gap-3 text-left disabled:cursor-not-allowed"
              >
                <span>
                  <span className="block text-[13.5px] text-slate-100 transition-colors group-enabled:group-hover:text-accent">{c.title}</span>
                  <span className="block text-[12.5px] text-slate-500">{c.about}</span>
                </span>
                <span className="shrink-0 text-[12.5px] tabular-nums text-slate-400">{s ? `${s.correct} of ${s.asked} correct` : "Not tried"}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {scope === "one" && <p className="mt-2 text-[12px] text-slate-500">Rounds of a single type use all 16 conditions. Switch above to play them.</p>}
    </div>
  );
}
