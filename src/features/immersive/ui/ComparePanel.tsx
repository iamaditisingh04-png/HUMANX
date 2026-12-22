"use client";

import { ORGANS } from "@/data/organs";
import { SYSTEMS } from "@/data/systems";
import { Pills } from "@/components/ui/Pills";
import { useAnatomyStore } from "@/lib/store";
import { useImmersiveStore } from "../immersiveStore";
import { useSpecimenSizes } from "../scene/specimenSizes";
import { PAIRS } from "../spatial";
import { Panel } from "./Panel";

const firstSentence = (s: string) => /^.*?[.!?](?=\s|$)/.exec(s)?.[0] ?? s;

function Picker({ label, value, onChange, loaded }: { label: string; value: string; onChange: (id: string) => void; loaded: string[] }) {
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-1 text-[12px] text-slate-400">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-9 rounded-control border border-line-strong bg-ink-950 px-2 text-[13px] text-slate-100">
        {SYSTEMS.map((s) => {
          const ids = loaded.filter((id) => ORGANS[id]?.system === s.id && id !== "skin");
          return ids.length ? (
            <optgroup key={s.id} label={s.name}>
              {ids.map((id) => (
                <option key={id} value={id}>
                  {ORGANS[id].name}
                </option>
              ))}
            </optgroup>
          ) : null;
        })}
      </select>
    </label>
  );
}

/** Two structures side by side, turned together, at true relative size or the same size. */
export function ComparePanel({ sheet }: { sheet: boolean }) {
  const loaded = useAnatomyStore((s) => s.loadedIds);
  const { a, b, proportional } = useImmersiveStore((s) => s.compare);
  const sizes = useSpecimenSizes();
  const set = useImmersiveStore.getState().setCompare;
  const row = (label: string, f: (id: string) => string) => (
    <tr className="border-t border-line align-top">
      <th scope="row" className="py-1.5 pr-3 text-left font-normal text-slate-500">
        {label}
      </th>
      <td className="py-1.5 pr-3 text-slate-200">{f(a)}</td>
      <td className="py-1.5 text-slate-200">{f(b)}</td>
    </tr>
  );
  return (
    <Panel title="Compare structures" sheet={sheet} wide>
      <div className="flex flex-wrap gap-1.5">
        {PAIRS.filter((p) => loaded.includes(p.a) && loaded.includes(p.b)).map((p) => (
          <button
            key={p.label}
            type="button"
            aria-pressed={p.a === a && p.b === b}
            onClick={() => set({ a: p.a, b: p.b })}
            className={`h-8 rounded-control border px-2.5 text-[12px] transition-colors ${p.a === a && p.b === b ? "border-accent/60 bg-accent-soft text-cyan-50" : "border-line text-slate-300 hover:border-accent/40"}`}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <Picker label="Left" value={a} onChange={(id) => set({ a: id })} loaded={loaded} />
        <Picker label="Right" value={b} onChange={(id) => set({ b: id })} loaded={loaded} />
        <Pills
          label="Size"
          value={proportional ? "true" : "same"}
          onChange={(v) => set({ proportional: v === "true" })}
          items={[
            { key: "true", label: "True size" },
            { key: "same", label: "Same size" },
          ]}
        />
      </div>
      <table className="mt-3 w-full text-[12.5px] leading-snug">
        <thead>
          <tr>
            <th className="sr-only">Property</th>
            <th scope="col" className="pb-1 text-left font-display text-[14px] font-normal text-medical">{ORGANS[a]?.name}</th>
            <th scope="col" className="pb-1 text-left font-display text-[14px] font-normal text-medical">{ORGANS[b]?.name}</th>
          </tr>
        </thead>
        <tbody>
          {row("System", (id) => SYSTEMS.find((s) => s.id === ORGANS[id]?.system)?.name ?? "")}
          {row("Type", (id) => ORGANS[id]?.kind ?? "")}
          {row("Region", (id) => ORGANS[id]?.region ?? "")}
          {row("Longest side here", (id) => (sizes[id] ? `${(sizes[id] * 100).toFixed(1)} cm` : "…"))}
          {row("About", (id) => firstSentence(ORGANS[id]?.description ?? ""))}
        </tbody>
      </table>
      <p className="mt-2 text-[12px] leading-snug text-slate-500">
        Sizes are measured from this model, one adult body; real sizes vary from person to person. Drag, pinch or use your hand to turn both together.
      </p>
    </Panel>
  );
}
