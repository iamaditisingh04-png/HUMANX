"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { BookMarked, Box } from "lucide-react";
import { getTopic, membersOfBase } from "@/data/topics";
import { loadResearch, useResearch } from "@/features/research/store";
import { withReturn } from "@/lib/navigation";
import type { LearningEvent } from "../events";
import { recentStructures } from "../recent";

/** "Pick up again": recently explored structures and saved research, each one click from where it lives. */
export function PickUp({ events }: { events: readonly LearningEvent[] }) {
  useEffect(() => loadResearch(), []);
  const papers = useResearch((s) => s.papers);
  const structures = useMemo(() => recentStructures(events), [events]);
  const saved = useMemo(() => Object.values(papers).sort((a, b) => b.savedAt - a.savedAt), [papers]);
  if (!structures.length && !saved.length) return null;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {structures.length > 0 && (
        <div className="rounded-card border border-line bg-ink-900/40 p-4">
          <p className="flex items-center gap-2 text-[12px] uppercase tracking-[0.14em] text-slate-500">
            <Box size={13} aria-hidden /> Recently explored
          </p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {structures.map((key) => {
              const t = getTopic(key)!;
              return (
                <li key={key}>
                  <Link href={withReturn(`/explorer?focus=${membersOfBase(t.id)[0]}`, "/learning")} className="inline-flex h-8 items-center rounded-control border border-line-strong px-2.5 text-[12.5px] text-slate-200 hover:border-accent/50">
                    {t.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {saved.length > 0 && (
        <div className="rounded-card border border-line bg-ink-900/40 p-4">
          <p className="flex items-center justify-between gap-2 text-[12px] uppercase tracking-[0.14em] text-slate-500">
            <span className="flex items-center gap-2">
              <BookMarked size={13} aria-hidden /> Saved research
            </span>
            <Link href="/research?tab=library" className="normal-case tracking-normal text-cyan-200 hover:underline">
              Library ({saved.length})
            </Link>
          </p>
          <ul className="mt-2 flex flex-col gap-1.5">
            {saved.slice(0, 2).map((p) => (
              <li key={p.id}>
                <Link href={`/research/paper/${p.id}`} className="line-clamp-2 text-[12.5px] leading-snug text-slate-200 hover:text-cyan-100">
                  {p.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
