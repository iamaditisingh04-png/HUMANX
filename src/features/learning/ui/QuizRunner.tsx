"use client";

import { track } from "@/features/progress/recorder";
import { worldOfPath } from "@/features/progress/worlds";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ExternalLink, RotateCw, Shuffle, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorNotice, StepProgress } from "@/components/ui/feedback";
import { CheckDraw, Odometer } from "@/components/ui/motion/numbers";
import { QuestionCard } from "@/components/ui/QuestionCard";
import { getTopic, type TopicKey } from "@/data/topics";
import { checkBackend, useBackend } from "@/features/ai-tutor/ask";
import { useGuideStore } from "@/features/tour-guide/guideStore";
import { ease } from "@/lib/motion";
import { useAnatomyStore } from "@/lib/store";
import { useLearningStore } from "../learningStore";
import { buildQuiz, gradeShort, TYPE_LABEL, type Quiz, type QuizQuestion } from "../quiz";

type Of<T extends QuizQuestion["type"]> = Extract<QuizQuestion, { type: T }>;

function Feedback({ right, children }: { right: boolean; children: React.ReactNode }) {
  return (
    <p role="status" className="mt-3 text-[13px] leading-relaxed text-slate-300">
      <span className={right ? "text-emerald-200" : "text-rose-200"}>{right ? "Correct. " : "Not quite. "}</span>
      {children}
    </p>
  );
}

function ShortAnswer({ q, onAnswer }: { q: Of<"short">; onAnswer: (ok: boolean) => void }) {
  const id = useId();
  const [text, setText] = useState("");
  const [result, setResult] = useState<boolean | null>(null);
  const check = (given: string) => {
    const ok = gradeShort(given, q.accepted);
    setResult(ok);
    onAnswer(ok);
  };
  return (
    <form
      className="rounded-card border border-line bg-ink-850/60 p-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (result === null && text.trim()) check(text);
      }}
    >
      <label htmlFor={id} className="mb-2.5 block text-[13.5px] leading-snug text-slate-100">
        {q.q}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          value={text}
          readOnly={result !== null}
          maxLength={60}
          autoComplete="off"
          onChange={(e) => setText(e.target.value)}
          className="h-10 min-w-0 flex-1 rounded-control border border-line-strong bg-ink-950 px-3 text-[13.5px] text-slate-100 focus:border-accent/60 focus:outline-none"
        />
        {result === null && (
          <Button type="submit" disabled={!text.trim()}>
            Check
          </Button>
        )}
      </div>
      {result === null ? (
        <button type="button" onClick={() => check("")} className="mt-2.5 text-[12.5px] text-slate-400 underline decoration-slate-600 underline-offset-2 hover:text-slate-100">
          I don’t know, show the answer
        </button>
      ) : (
        <Feedback right={result}>
          {!result && `The answer is ${q.reference.toLowerCase()}. `}
          {q.explain}
        </Feedback>
      )}
    </form>
  );
}

function MatchPairs({ q, onAnswer }: { q: Of<"match">; onAnswer: (ok: boolean) => void }) {
  const id = useId();
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  const ready = q.pairs.every((p) => picked[p.left]);
  const right = q.pairs.every((p) => picked[p.left] === p.right);
  return (
    <div className="rounded-card border border-line bg-ink-850/60 p-3.5">
      <p className="mb-3 text-[13.5px] leading-snug text-slate-100">{q.q}</p>
      <div className="flex flex-col gap-3">
        {q.pairs.map((p, i) => {
          const ok = picked[p.left] === p.right;
          return (
            <div key={p.left}>
              <label htmlFor={`${id}-${i}`} className="mb-1 flex items-center gap-1.5 text-[13px] font-medium text-slate-200">
                {done && (ok ? <CheckDraw size={13} label="Correct" /> : <X size={13} aria-label="Wrong" className="text-error" />)}
                {p.left}
              </label>
              {done ? (
                <p className={`text-[12.5px] leading-relaxed ${ok ? "text-slate-300" : "text-rose-100"}`}>{ok ? p.right : `Correct match: ${p.right}`}</p>
              ) : (
                <select
                  id={`${id}-${i}`}
                  value={picked[p.left] ?? ""}
                  onChange={(e) => setPicked((s) => ({ ...s, [p.left]: e.target.value }))}
                  className="h-10 w-full rounded-control border border-line-strong bg-ink-950 px-2.5 text-[13px] text-slate-100 focus:border-accent/60 focus:outline-none"
                >
                  <option value="">Choose a match</option>
                  {q.shuffled.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              )}
            </div>
          );
        })}
      </div>
      {done ? (
        <Feedback right={right}>{q.explain}</Feedback>
      ) : (
        <div className="mt-3.5">
          <Button
            disabled={!ready}
            onClick={() => {
              setDone(true);
              onAnswer(right);
            }}
          >
            Check matches
          </Button>
        </div>
      )}
    </div>
  );
}

/** Clears the way to a structure and hides its name, then puts the student's own view back. */
function useFindStage(q: QuizQuestion | undefined) {
  useEffect(() => {
    if (q?.type !== "find") return;
    const { hiddenIds, hiddenSystems, isolatedId, layerMode, showLabels, highlightIds, selectedId } = useAnatomyStore.getState();
    useAnatomyStore.setState({ hiddenIds: new Set(q.hide), hiddenSystems: new Set(), isolatedId: null, layerMode: "dissected", showLabels: false, highlightIds: [] });
    useAnatomyStore.getState().sendCamera({ type: "frame", organIds: q.frame, direction: [0.2, 0.05, 1] });
    return () => useAnatomyStore.setState({ hiddenIds, hiddenSystems, isolatedId, layerMode, showLabels, highlightIds, selectedId });
  }, [q]);
}

function Question({ q, onAnswer }: { q: QuizQuestion; onAnswer: (ok: boolean) => void }) {
  const card = useMemo(() => {
    if (q.type === "choice") return { kind: "choice" as const, q: q.q, options: q.options, answer: q.answer, explain: q.explain };
    if (q.type === "truefalse") return { kind: "choice" as const, q: q.q, options: ["True", "False"], answer: q.answer ? 0 : 1, explain: q.explain };
    if (q.type === "find") return { kind: "find" as const, q: q.q, target: q.target, explain: q.explain };
    return null;
  }, [q]);
  if (q.type === "short") return <ShortAnswer q={q} onAnswer={onAnswer} />;
  if (q.type === "match") return <MatchPairs q={q} onAnswer={onAnswer} />;
  return <QuestionCard question={card!} onAnswer={onAnswer} />;
}

/**
 * A knowledge check. The score counts first tries only and is saved once, when the last
 * question has been answered. An unfinished quiz is not recorded.
 */
export function QuizRunner({ topic, onClose, closeLabel = "Close quiz", revision = false }: { topic: TopicKey; onClose: () => void; closeLabel?: string; revision?: boolean }) {
  const path = usePathname();
  const level = useLearningStore((s) => s.level);
  const backend = useBackend((s) => s.backend);
  const title = getTopic(topic)?.title ?? "";

  const fresh = useCallback(() => {
    // "Find it" needs the 3D body beside the question, and a tour must not be fighting over it.
    const canFind = path === "/explorer" && !useGuideStore.getState().active && window.matchMedia("(min-width: 1024px)").matches;
    const ids = useAnatomyStore.getState().loadedIds;
    return buildQuiz(topic, { level: useLearningStore.getState().level, loaded: canFind && ids.length ? ids : null });
  }, [path, topic]);

  const [quiz, setQuiz] = useState<Quiz | null>(fresh);
  const [at, setAt] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [finished, setFinished] = useState(false);
  const [round, setRound] = useState(0);
  const [ai, setAi] = useState<"idle" | "writing" | { error: string }>("idle");
  const abort = useRef<AbortController | null>(null);
  useEffect(() => {
    void checkBackend();
    return () => abort.current?.abort();
  }, []);

  const begin = (next: Quiz | null) => {
    setQuiz(next);
    setAt(0);
    setResults([]);
    setFinished(false);
    setRound((r) => r + 1);
  };
  const write = async () => {
    setAi("writing");
    abort.current = new AbortController();
    try {
      const res = await fetch("/api/tutor/quiz", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ topic, level }), signal: abort.current.signal });
      const body = (await res.json().catch(() => null)) as { quiz?: Quiz; error?: string } | null;
      if (!res.ok || !body?.quiz) throw new Error(body?.error ?? "The AI could not write a quiz.");
      begin(body.quiz);
      setAi("idle");
    } catch (err) {
      if (!abort.current?.signal.aborted) setAi({ error: err instanceof TypeError ? "The AI service could not be reached." : (err as Error).message });
    }
  };

  const q = finished ? undefined : quiz?.questions[at];
  useFindStage(q);

  if (!quiz)
    return (
      <EmptyState title={`No quiz for ${title} yet`} action={<Button size="sm" onClick={onClose}>{closeLabel}</Button>}>
        The 3D model has no structures from this system, so HUMANX has nothing it can fairly ask.
      </EmptyState>
    );

  const total = quiz.questions.length;
  const answered = results[at] !== undefined;
  const score = results.filter(Boolean).length;
  const answer = (ok: boolean) => {
    if (results[at] !== undefined) return;
    setResults((r) => Object.assign([...r], { [at]: ok }));
    track({ kind: "answered", ref: `quiz:${topic}:${at}`, correct: ok, world: worldOfPath(window.location.pathname) });
  };
  const next = () => {
    if (at + 1 < total) return setAt(at + 1);
    setFinished(true);
    useLearningStore.getState().recordQuiz({ topic, correct: score, total });
    track({ kind: revision ? "revision_completed" : "quiz_completed", ref: topic, score: score / total, world: worldOfPath(window.location.pathname) });
  };

  return (
    <section aria-label={`Quiz: ${title}`} className="flex flex-col gap-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[19px] leading-snug text-medical">{title}</h2>
          <p className="mt-0.5 text-[12.5px] text-slate-400">{quiz.origin === "ai" ? "Questions written by AI from the cited sources" : "Questions from HUMANX content"}</p>
        </div>
        <Button size="sm" variant="ghost" icon={X} onClick={onClose}>
          {closeLabel}
        </Button>
      </header>

      {finished ? (
        <div>
          <p className="flex items-baseline gap-2 font-display text-[40px] leading-none text-medical">
            <Odometer value={score} />
            <span className="text-[18px] text-slate-400">of {total} right on the first try</span>
          </p>
          <ul className="mt-5 flex flex-col gap-3">
            {quiz.questions.map((x, i) => (
              <li key={i} className="flex gap-2.5 text-[13px] leading-relaxed">
                {results[i] ? <Check size={14} aria-label="Correct" className="mt-1 shrink-0 text-success" /> : <X size={14} aria-label="Missed" className="mt-1 shrink-0 text-error" />}
                <div>
                  <p className="text-slate-200">{x.q}</p>
                  {!results[i] && <p className="mt-0.5 text-slate-400">{x.type === "match" ? x.pairs.map((p) => `${p.left}: ${p.right.charAt(0).toLowerCase()}${p.right.slice(1)}`).join(". ") : x.explain}</p>}
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button variant="primary" icon={Shuffle} onClick={() => begin(fresh())}>
              New questions
            </Button>
            <Button icon={RotateCw} onClick={() => begin({ ...quiz })}>
              Try these again
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div>
            <div className="flex items-center justify-between text-[12px] text-slate-400">
              <span>{TYPE_LABEL[q!.type]}</span>
              <span className="tabular-nums">
                {at + 1} of {total}
              </span>
            </div>
            <StepProgress steps={quiz.questions.map((x) => TYPE_LABEL[x.type])} current={at} label="Quiz progress" />
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={`${round}-${at}`} initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10, transition: { duration: 0.12 } }} transition={{ duration: 0.25, ease: ease.out }}>
              <Question q={q!} onAnswer={answer} />
            </motion.div>
          </AnimatePresence>
          {answered && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              {q!.source ? (
                <a href={q!.source.url} target="_blank" rel="noreferrer" className="text-[12.5px] text-slate-400 underline decoration-slate-600 underline-offset-2 hover:text-accent">
                  {q!.source.label}
                  <ExternalLink size={11} aria-hidden className="ml-1 inline align-[-1px]" />
                </a>
              ) : (
                <span />
              )}
              <Button variant="primary" onClick={next}>
                {at + 1 < total ? "Next question" : "See your score"}
              </Button>
            </div>
          )}
        </>
      )}

      {backend.status === "live" && (finished || (at === 0 && !answered && quiz.origin === "built-in")) && (
        <div className="border-t border-line pt-3">
          {typeof ai === "object" ? (
            <ErrorNotice what={ai.error} fix="The questions from HUMANX content still work." onRetry={() => void write()} />
          ) : (
            <Button size="sm" variant="ai" icon={Sparkles} busy={ai === "writing"} onClick={() => void write()}>
              {ai === "writing" ? "Writing questions…" : "Have AI write new questions"}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
