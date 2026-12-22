"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ErrorNotice, SkeletonText } from "@/components/ui/feedback";
import { formatTopic } from "../recapText";
import type { Recap as RecapData } from "../model";

const minutes = (a: number | null, b: number | null) => (a && b ? Math.max(1, Math.round((b - a) / 60_000)) : null);

/** The session afterwards: only what was recorded while it ran. */
export function Recap({ id, title }: { id: string; title: string }) {
  const [data, setData] = useState<{ room: { topic: string | null; objectives: string[] }; recap: RecapData } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = async () => {
    setError(null);
    const res = await fetch(`/api/rooms/${id}/recap`, { cache: "no-store" });
    const body = await res.json().catch(() => ({}));
    if (res.ok) setData(body);
    else setError(body.error ?? "The recap could not be loaded.");
  };
  useEffect(() => {
    void load();
  }, [id]);

  const r = data?.recap;
  const length = r ? minutes(r.startedAt, r.endedAt) : null;
  return (
    <main className="thin-scroll flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-[820px] flex-col gap-8 px-4 py-10 sm:px-6">
        <header>
          <Link href="/classroom" className="inline-flex items-center gap-1 text-[12.5px] text-slate-400 hover:text-slate-100">
            <ArrowLeft size={13} /> Sessions
          </Link>
          <p className="mt-4 font-mono text-[10.5px] uppercase tracking-[0.2em] text-cyan-200/60">Session recap</p>
          <h1 className="mt-1 font-display text-[30px] leading-tight text-medical">{title}</h1>
          {r && (
            <p className="mt-2 text-[13px] text-slate-400">
              {r.startedAt && new Date(r.startedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
              {length && ` · ${length} min`} · {r.participants} {r.participants === 1 ? "person" : "people"}
              {data?.room.topic && ` · ${formatTopic(data.room.topic)}`}
            </p>
          )}
        </header>
        {error ? (
          <ErrorNotice what={error} fix="Check your connection and try again." onRetry={() => void load()} />
        ) : !r ? (
          <SkeletonText rows={5} />
        ) : (
          <>
            {data.room.objectives.length > 0 && (
              <Section title="Objectives">
                <ul className="list-disc pl-5 text-[13.5px] leading-relaxed text-slate-200">
                  {data.room.objectives.map((o) => (
                    <li key={o}>{o}</li>
                  ))}
                </ul>
              </Section>
            )}
            <Section title="Structures shown">
              {r.structures.length ? (
                <p className="text-[13.5px] leading-relaxed text-slate-200">{r.structures.map((s) => s.name).join(", ")}</p>
              ) : (
                <Empty>No structures were shared.</Empty>
              )}
              {r.tours.length > 0 && <p className="mt-2 text-[13px] text-slate-400">Guided: {r.tours.join(", ")}</p>}
            </Section>
            <Section title="Notes">
              {r.annotations.length ? (
                <ul className="flex flex-col gap-1.5">
                  {r.annotations.map((a, i) => (
                    <li key={i} className="text-[13.5px] text-slate-200">
                      <span className="text-cyan-200/80">{a.structure}:</span> {a.text}
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty>No notes were pinned.</Empty>
              )}
            </Section>
            <Section title="Live checks">
              {r.checks.length ? (
                <ol className="flex flex-col gap-5">
                  {r.checks.map((c, i) => (
                    <li key={i}>
                      <p className="text-[14px] text-slate-100">{c.question}</p>
                      <p className="mt-1 text-[13px] text-emerald-200">Answer: {c.answer}</p>
                      {c.result && (
                        <p className="text-[12.5px] text-slate-400">
                          {c.result.right} of {c.result.answered} answered correctly
                        </p>
                      )}
                      <p className="text-[12.5px] text-slate-400">{c.yours ? `You answered “${c.yours.given}” (${c.yours.correct ? "right" : "not right"}). Only you see this.` : "You did not answer."}</p>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">{c.explain}</p>
                    </li>
                  ))}
                </ol>
              ) : (
                <Empty>No checks were run.</Empty>
              )}
            </Section>
            <Section title="Questions asked">
              {r.questions.asked ? (
                <>
                  <p className="mb-2 text-[12.5px] text-slate-400">
                    {r.questions.answered} of {r.questions.asked} marked answered
                  </p>
                  <ul className="list-disc pl-5 text-[13.5px] leading-relaxed text-slate-200">
                    {r.questions.texts.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                </>
              ) : (
                <Empty>No questions were asked.</Empty>
              )}
            </Section>
            <p className="text-[12px] text-slate-600">Built only from what was recorded during the session. Sessions and their recaps are deleted 30 days after they end.</p>
          </>
        )}
      </div>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line pt-5">
      <h2 className="mb-3 font-display text-[19px] text-medical">{title}</h2>
      {children}
    </section>
  );
}
const Empty = ({ children }: { children: React.ReactNode }) => <p className="text-[13px] text-slate-500">{children}</p>;
