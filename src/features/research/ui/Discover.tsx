"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Activity, Box, Clock, HeartPulse, History, Microscope } from "lucide-react";
import { SYSTEMS } from "@/data/systems";
import { RESEARCH_TOPICS, TOPIC_BY_ID, type ResearchTopic, type TopicKind } from "@/lib/research/anatomy";
import type { SystemId } from "@/types/anatomy";
import { useResearch } from "../store";

const KIND: Record<TopicKind, { label: string; icon: typeof Box; about: string }> = {
  structure: { label: "Structures", icon: Box, about: "Anatomy modelled in HUMANX" },
  process: { label: "Physiological processes", icon: Activity, about: "How the system works" },
  condition: { label: "Conditions", icon: HeartPulse, about: "Disease research" },
};

const present = [...new Set(RESEARCH_TOPICS.map((t) => t.system))];

/** Starting points: every topic is a MeSH heading, so its papers are the ones NLM indexed under it. */
export function Discover({ onTopic, onSearch }: { onTopic: (t: ResearchTopic) => void; onSearch: (params: string) => void }) {
  const [system, setSystem] = useState<SystemId>("cardiovascular");
  const topics = useResearch((s) => s.topics);
  const searches = useResearch((s) => s.searches);
  const reading = useResearch((s) => s.reading);
  const groups = useMemo(() => (Object.keys(KIND) as TopicKind[]).map((k) => ({ kind: k, items: RESEARCH_TOPICS.filter((t) => t.system === system && t.kind === k) })).filter((g) => g.items.length), [system]);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
      <section aria-labelledby="explore-h" className="flex flex-col gap-5">
        <div>
          <h2 id="explore-h" className="font-display text-[22px] text-slate-50">Explore the science by body system</h2>
          <p className="measure mt-1 text-[13px] leading-relaxed text-slate-400">
            Each topic is a MeSH heading, the vocabulary the U.S. National Library of Medicine uses to index papers. Choosing one finds papers indexed under it, with a link back to the structure in 3D where HUMANX models it.
          </p>
        </div>
        <div role="tablist" aria-label="Body system" className="flex flex-wrap gap-1.5">
          {SYSTEMS.filter((s) => present.includes(s.id)).map((s) => (
            <button
              key={s.id}
              role="tab"
              aria-selected={system === s.id}
              onClick={() => setSystem(s.id)}
              className={`flex h-8 items-center gap-2 rounded-control border px-3 text-[12.5px] ${system === s.id ? "border-accent/60 bg-accent-soft text-cyan-50" : "border-line text-slate-400 hover:text-slate-100"}`}
            >
              <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: s.color }} />
              {s.name}
            </button>
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {groups.map((g) => {
            const K = KIND[g.kind];
            return (
              <div key={g.kind} className="rounded-card border border-line bg-ink-900/50 p-4">
                <h3 className="flex items-center gap-2 text-[13px] font-medium text-slate-100">
                  <K.icon size={14} aria-hidden className="text-cyan-200/70" /> {K.label}
                </h3>
                <p className="mb-3 text-[11.5px] text-slate-500">{K.about}</p>
                <ul className="flex flex-col gap-1">
                  {g.items.map((t) => (
                    <li key={t.id}>
                      <button type="button" onClick={() => onTopic(t)} className="group flex w-full items-center justify-between gap-2 rounded-xs px-2 py-1.5 text-left text-[13px] text-slate-200 hover:bg-white/[0.04] hover:text-cyan-50">
                        <span>{t.label}</span>
                        <span className="flex items-center gap-1 text-slate-600 group-hover:text-slate-400">
                          {t.organ && <Box size={11} aria-label="Has a 3D structure" />}
                          {t.disease && <Microscope size={11} aria-label="In the Pathology Lab" />}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
      <aside className="flex flex-col gap-6" aria-label="Your recent research">
        <Recent title="Continue reading" icon={Clock} empty="Papers you open appear here.">
          {reading.slice(0, 5).map((r) => (
            <li key={r.paperId}>
              <Link href={`/research/paper/${r.paperId}`} className="line-clamp-2 text-[12.5px] leading-snug text-slate-200 hover:text-cyan-100">
                {r.title}
              </Link>
            </li>
          ))}
        </Recent>
        <Recent title="Recently explored topics" icon={Activity} empty="Topics you explore appear here.">
          {topics.slice(0, 6).flatMap((t) => {
            const topic = TOPIC_BY_ID.get(t.id);
            return topic
              ? [
                  <li key={t.id}>
                    <button type="button" onClick={() => onTopic(topic)} className="text-[12.5px] text-slate-200 hover:text-cyan-100">
                      {topic.label}
                    </button>
                  </li>,
                ]
              : [];
          })}
        </Recent>
        <Recent title="Previous searches" icon={History} empty="Your searches appear here, so you can run them again.">
          {searches.slice(0, 6).map((s) => (
            <li key={s.params}>
              <button type="button" onClick={() => onSearch(s.params)} className="text-left text-[12.5px] text-slate-200 hover:text-cyan-100">
                {s.label}
              </button>
            </li>
          ))}
        </Recent>
      </aside>
    </div>
  );
}

function Recent({ title, icon: Icon, empty, children }: { title: string; icon: typeof Box; empty: string; children: React.ReactNode[] }) {
  return (
    <div>
      <h3 className="mb-2 flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.18em] text-slate-500">
        <Icon size={12} aria-hidden /> {title}
      </h3>
      {children.length ? <ul className="flex flex-col gap-1.5">{children}</ul> : <p className="text-[12px] text-slate-600">{empty}</p>}
    </div>
  );
}
