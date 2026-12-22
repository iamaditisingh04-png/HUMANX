"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Box, FileText, Lightbulb, Quote, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ErrorNotice } from "@/components/ui/feedback";
import { IntelligenceMark } from "@/features/ai-tutor/ui/IntelligenceMark";
import { call } from "@/features/courses/client";
import { ORGANS } from "@/data/organs";
import { TASKS, type AssistAnswer, type Task } from "@/lib/research/assist";
import { explorerHref, useBackHere } from "./TopicLinks";

let live: Promise<boolean> | null = null;
/** Whether the server has an AI key (asked once per page load). */
export function useAiLive(): boolean | null {
  const [state, setState] = useState<boolean | null>(null);
  useEffect(() => {
    live ??= call<{ live: boolean }>("/api/tutor").then((r) => r.ok && r.data.live);
    void live.then(setState);
  }, []);
  return state;
}

function Band({ tone, icon: Icon, title, about, children }: { tone: "source" | "simple" | "ai"; icon: typeof Quote; title: string; about: string; children: React.ReactNode }) {
  const tones = { source: "border-emerald-400/30 bg-emerald-400/[0.04]", simple: "border-cyan-300/25 bg-cyan-300/[0.03]", ai: "border-violet/40 bg-violet-soft/20" };
  const ink = { source: "text-emerald-200", simple: "text-cyan-100", ai: "text-violet-bright" };
  return (
    <section className={`rounded-control border p-3.5 ${tones[tone]}`}>
      <h4 className={`flex items-center gap-2 text-[12.5px] font-medium ${ink[tone]}`}>
        <Icon size={13} aria-hidden /> {title}
      </h4>
      <p className="mb-2 text-[11px] text-slate-500">{about}</p>
      {children}
    </section>
  );
}

const Cite = ({ n }: { n: number }) => (
  <a href={`#src-${n}`} className="ml-1 align-super font-mono text-[10px] text-cyan-200 hover:underline">
    [{n}]
  </a>
);

export function AnswerView({ answer }: { answer: AssistAnswer }) {
  const back = useBackHere();
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-[15px] font-medium text-slate-50">{answer.title}</h3>
      <Band tone="source" icon={Quote} title="What the source reports" about="Each point is tied to a quote that HUMANX found word for word in the source.">
        {answer.reported.length ? (
          <ul className="flex flex-col gap-2.5">
            {answer.reported.map((r, i) => (
              <li key={i} className="text-[13px] leading-relaxed text-slate-100">
                {r.text}
                <Cite n={r.source} />
                <blockquote className="mt-1 border-l-2 border-emerald-400/40 pl-2 text-[12px] italic text-slate-400">“{r.quote}”</blockquote>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[12.5px] text-slate-500">No statement could be tied to a quote from the source.</p>
        )}
      </Band>
      {answer.simplified.length > 0 && (
        <Band tone="simple" icon={Lightbulb} title="In simpler words" about="An explanation for learning. It may simplify; check the source for detail.">
          <ul className="flex list-disc flex-col gap-1.5 pl-4 text-[13px] leading-relaxed text-slate-200">
            {answer.simplified.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </Band>
      )}
      {(answer.interpretation.length > 0 || answer.unverified.length > 0 || answer.agreements.length > 0 || answer.disagreements.length > 0) && (
        <Band tone="ai" icon={Sparkles} title="AI interpretation, not established fact" about="Inferences by the AI from the sources above. Treat them as ideas to check.">
          <div className="flex flex-col gap-2.5 text-[13px] leading-relaxed text-slate-200">
            {answer.agreements.length > 0 && (
              <div>
                <p className="text-[11.5px] uppercase tracking-[0.12em] text-slate-500">Where they seem to agree</p>
                <ul className="mt-1 flex list-disc flex-col gap-1 pl-4">
                  {answer.agreements.map((a, i) => (
                    <li key={i}>
                      {a.text}
                      {a.sources.map((n) => (
                        <Cite key={n} n={n} />
                      ))}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {answer.disagreements.length > 0 && (
              <div>
                <p className="text-[11.5px] uppercase tracking-[0.12em] text-slate-500">Where they seem to differ</p>
                <ul className="mt-1 flex list-disc flex-col gap-1 pl-4">
                  {answer.disagreements.map((a, i) => (
                    <li key={i}>
                      {a.text}
                      {a.sources.map((n) => (
                        <Cite key={n} n={n} />
                      ))}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {answer.interpretation.length > 0 && (
              <ul className="flex list-disc flex-col gap-1 pl-4">
                {answer.interpretation.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            )}
            {answer.unverified.length > 0 && (
              <div className="rounded-xs border border-warning/30 p-2">
                <p className="flex items-center gap-1.5 text-[11.5px] text-amber-200">
                  <AlertTriangle size={12} aria-hidden /> Offered as reported, but HUMANX could not find the quote in the source
                </p>
                <ul className="mt-1 flex list-disc flex-col gap-1 pl-4 text-[12.5px] text-slate-300">
                  {answer.unverified.map((u, i) => (
                    <li key={i}>{u.text}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Band>
      )}
      {answer.questions.length > 0 && (
        <section className="rounded-control border border-line p-3.5">
          <h4 className="text-[12.5px] font-medium text-slate-100">Questions to investigate</h4>
          <ol className="mt-1.5 flex list-decimal flex-col gap-1 pl-5 text-[13px] text-slate-200">
            {answer.questions.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ol>
        </section>
      )}
      {answer.notReported.length > 0 && (
        <section className="rounded-control border border-line p-3.5">
          <h4 className="text-[12.5px] font-medium text-slate-100">Not reported in the available text</h4>
          <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-5 text-[12.5px] text-slate-400">
            {answer.notReported.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
        </section>
      )}
      {answer.anatomy.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[12px] text-slate-400">The AI suggests looking at:</span>
          {answer.anatomy.map((id) => (
            <Link key={id} href={explorerHref(id, back)} className="inline-flex h-7 items-center gap-1.5 rounded-xs border border-line px-2 text-[12px] text-slate-200 hover:border-accent/50">
              <Box size={12} aria-hidden /> {ORGANS[id].name}
            </Link>
          ))}
        </div>
      )}
      <section aria-label="Sources used" className="border-t border-line pt-2.5">
        <h4 className="mb-1 flex items-center gap-1.5 text-[11.5px] uppercase tracking-[0.12em] text-slate-500">
          <FileText size={12} aria-hidden /> Sources used
        </h4>
        <ol className="flex flex-col gap-1">
          {answer.sources.map((s) => (
            <li key={s.n} id={`src-${s.n}`} className="text-[12px] text-slate-300">
              <span className="font-mono text-cyan-200">[{s.n}]</span>{" "}
              <Link href={`/research/paper/${s.id}`} className="hover:text-cyan-100">
                {s.title}
              </Link>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-[11px] text-slate-600">Written by AI (Claude) from the abstracts{answer.sources.length ? "" : ""} and any stated limitations. Educational only, not medical advice.</p>
      </section>
    </div>
  );
}

/** The assistant for one paper, or for a comparison. */
export function Assistant({ paperIds, mode }: { paperIds: string[]; mode: "paper" | "compare" }) {
  const ai = useAiLive();
  const [busy, setBusy] = useState<Task | null>(null);
  const [answer, setAnswer] = useState<AssistAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [term, setTerm] = useState("");
  const tasks: Task[] = mode === "compare" ? ["compare"] : ["summarize", "limitations", "mechanism", "questions"];

  const run = async (task: Task) => {
    setBusy(task);
    setError(null);
    const r = await call<{ answer: AssistAnswer }>("/api/research/assist", { method: "POST", body: { task, papers: paperIds, term: task === "explain" ? term : undefined } });
    setBusy(null);
    if (r.ok) setAnswer(r.data.answer);
    else setError(r.error);
  };

  return (
    <section aria-labelledby="assist-h" className="rounded-card border border-line bg-ink-900/60 p-4">
      <h3 id="assist-h" className="flex items-center gap-2 text-[14px] font-medium text-slate-50">
        <IntelligenceMark size={16} /> Research assistant
      </h3>
      <p className="mb-3 mt-1 text-[12px] leading-relaxed text-slate-400">HUMANX Intelligence reads the abstract{mode === "compare" ? "s" : ""} retrieved above and keeps what the source reports apart from simplification and its own interpretation.</p>
      {ai === false ? (
        <p role="status" className="rounded-control border border-line p-3 text-[12.5px] text-slate-400">
          The research assistant needs an AI key on the HUMANX server, and none is configured. Nothing is generated without it: the paper, its abstract and the evidence details above all come from the sources.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {tasks.map((t) => (
              <Button key={t} size="sm" variant="ai" busy={busy === t} disabled={ai === null || (busy !== null && busy !== t)} onClick={() => void run(t)} aria-description={TASKS[t].about}>
                {TASKS[t].label}
              </Button>
            ))}
          </div>
          {mode === "paper" && (
            <form
              className="mt-2 flex flex-wrap items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (term.trim().length >= 2) void run("explain");
              }}
            >
              <input value={term} onChange={(e) => setTerm(e.target.value)} maxLength={60} placeholder="A term from this paper, e.g. cardiomyocyte" aria-label="Term to explain" className="h-8 min-w-[220px] flex-1 rounded-control border border-line bg-ink-950 px-2.5 text-[12.5px] text-slate-100 placeholder:text-slate-600" />
              <Button size="sm" type="submit" variant="ai" busy={busy === "explain"} disabled={ai === null || term.trim().length < 2 || (busy !== null && busy !== "explain")}>
                Explain
              </Button>
            </form>
          )}
          {error && (
            <div className="mt-3">
              <ErrorNotice what={error} fix="Try again in a moment." />
            </div>
          )}
          {answer && (
            <div className="mt-4" aria-live="polite">
              <AnswerView answer={answer} />
            </div>
          )}
        </>
      )}
    </section>
  );
}
