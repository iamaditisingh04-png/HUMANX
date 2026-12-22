"use client";

import { AlertTriangle, CheckCircle2, CircleHelp, ExternalLink } from "lucide-react";
import type { SourceLink, TutorAnswer } from "../types";

/** Text with its citation marks turned into links to the numbered sources below. */
function Cited({ text, sources }: { text: string; sources: readonly SourceLink[] }) {
  return text.split(/(\[S\d{1,2}\])/).map((part, i) => {
    const n = Number(/^\[S(\d+)\]$/.exec(part)?.[1]);
    const s = n ? sources[n - 1] : null;
    if (!s) return part;
    return (
      <a key={i} href={s.url} target="_blank" rel="noreferrer" title={s.label} aria-label={`Source ${n}: ${s.label}`} className="ml-0.5 rounded-xs px-1 align-[2px] font-mono text-[10px] text-accent hover:bg-accent-soft">
        {n}
      </a>
    );
  });
}

export function Answer({ answer }: { answer: TutorAnswer }) {
  const { sources } = answer;
  const small = (points: string[]) =>
    points.map((p, i) => (
      <p key={i} className="measure text-[12.5px] leading-relaxed text-slate-400">
        <Cited text={p} sources={sources} />
      </p>
    ));
  return (
    <div className="flex flex-col gap-3.5">
      {answer.title && <h3 className="font-display text-[17px] leading-snug text-medical">{answer.title}</h3>}
      {answer.safetyNote && (
        <p className="flex items-start gap-2 rounded-control border border-warning/30 bg-warning-surface px-3 py-2.5 text-[13px] leading-relaxed text-amber-100">
          <AlertTriangle size={14} aria-hidden className="mt-1 shrink-0 text-warning" />
          {answer.safetyNote}
        </p>
      )}
      {answer.sections.map((s, i) => (
        <section key={i}>
          {s.heading && <h4 className="mb-1 text-[13px] font-medium text-slate-100">{s.heading}</h4>}
          {s.points.length === 1 ? (
            <p className="measure text-[13.5px] leading-relaxed text-slate-300">
              <Cited text={s.points[0]} sources={sources} />
            </p>
          ) : (
            <ul className="measure flex flex-col gap-1.5">
              {s.points.map((p, j) => (
                <li key={j} className="flex gap-2.5 text-[13.5px] leading-relaxed text-slate-300">
                  <span aria-hidden className="mt-[11px] h-px w-2 shrink-0 bg-accent" />
                  <span>
                    <Cited text={p} sources={sources} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
      {(answer.established.length > 0 || answer.uncertain.length > 0) && (
        <div className="flex flex-col gap-3 border-t border-line pt-3">
          {answer.established.length > 0 && (
            <section>
              <h4 className="mb-1 flex items-center gap-1.5 text-[12.5px] font-medium text-emerald-200">
                <CheckCircle2 size={13} aria-hidden /> Supported by the sources
              </h4>
              {small(answer.established)}
            </section>
          )}
          {answer.uncertain.length > 0 && (
            <section>
              <h4 className="mb-1 flex items-center gap-1.5 text-[12.5px] font-medium text-amber-200">
                <CircleHelp size={13} aria-hidden /> Simplified or uncertain
              </h4>
              {small(answer.uncertain)}
            </section>
          )}
        </div>
      )}
      {sources.length > 0 && <Sources sources={sources} />}
    </div>
  );
}

export function Sources({ sources }: { sources: readonly SourceLink[] }) {
  return (
    <section>
      <h4 className="mb-1 text-[12.5px] font-medium text-slate-300">Sources</h4>
      <ol className="flex flex-col gap-1">
        {sources.map((s, i) => (
          <li key={s.url} className="flex gap-2 text-[12.5px] leading-snug">
            <span aria-hidden className="w-3 shrink-0 font-mono text-[11px] leading-[1.6] text-slate-500">
              {i + 1}
            </span>
            <a href={s.url} target="_blank" rel="noreferrer" className="text-slate-300 underline decoration-slate-600 underline-offset-2 hover:text-accent">
              {s.label}
              <ExternalLink size={11} aria-hidden className="ml-1 inline align-[-1px] text-slate-500" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}
