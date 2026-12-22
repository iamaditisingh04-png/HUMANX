"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { SearchField } from "@/components/ui/SearchField";
import { ALL_TOPICS, getTopic, type Topic, type TopicKey } from "@/data/topics";

const GROUPS: { kind: Topic["kind"]; title: string }[] = [
  { kind: "system", title: "Body systems" },
  { kind: "simulation", title: "How the body works" },
  { kind: "disease", title: "Conditions" },
  { kind: "organ", title: "Structures" },
];

/** Every topic HUMANX has content for, with a search. Structures stay folded until asked for. */
export function TopicPicker({ label, chosen, onPick, exclude }: { label: string; chosen: (key: TopicKey) => boolean; onPick: (key: TopicKey) => void; exclude?: TopicKey[] }) {
  const [query, setQuery] = useState("");
  const [all, setAll] = useState(false);
  const q = query.trim().toLowerCase();
  const hits = ALL_TOPICS.filter((t) => !exclude?.includes(t.key) && (!q || t.title.toLowerCase().includes(q) || t.system.includes(q)));
  return (
    <div className="flex flex-col gap-4">
      <SearchField label={label} value={query} onChange={setQuery} example="kidneys" className="max-w-[420px]" />
      {!hits.length && <p className="text-[13px] text-slate-400">No topic matches “{query}”. Try a body part, a system or a condition.</p>}
      {GROUPS.map((g) => {
        const list = hits.filter((t) => t.kind === g.kind);
        if (!list.length) return null;
        const folded = g.kind === "organ" && !all && !q;
        return (
          <section key={g.kind}>
            <h3 className="mb-2 text-[13px] font-medium text-slate-300">{g.title}</h3>
            {folded ? (
              <Button size="sm" onClick={() => setAll(true)}>
                Show {list.length} structures
              </Button>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {list.map((t) => {
                  const on = chosen(t.key);
                  return (
                    <button
                      key={t.key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => onPick(t.key)}
                      className={`flex min-h-9 items-center gap-1.5 rounded-control border px-3 text-[13px] transition-colors ${on ? "border-accent-strong/60 bg-accent-soft text-slate-50" : "border-line text-slate-300 hover:border-line-strong hover:text-slate-50"}`}
                    >
                      {on && <Check size={13} aria-hidden className="text-accent" />}
                      {t.title}
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

export const topicTitle = (key: TopicKey) => getTopic(key)?.title ?? key;
