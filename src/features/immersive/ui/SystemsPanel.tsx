"use client";

import { Check, ChevronRight } from "lucide-react";
import { BodySwitch } from "@/components/anatomy/BodySwitch";
import { baseName, baseOf } from "@/data/topics";
import { useAnatomyStore } from "@/lib/store";
import { useImmersiveStore } from "../immersiveStore";
import { scope } from "../scope";
import { memberOf, systemsIn, systemsMissing, totalBases } from "../spatial";
import { Panel } from "./Panel";

/** Systems to move into, their structures, and what has been found so far this visit. */
export function SystemsPanel({ sheet }: { sheet: boolean }) {
  const loaded = useAnatomyStore((s) => s.loadedIds);
  const selected = useAnatomyStore((s) => s.selectedId);
  const current = useImmersiveStore((s) => s.system);
  const found = useImmersiveStore((s) => s.found);
  const systems = systemsIn(loaded);
  const total = totalBases(loaded);
  const missing = systemsMissing(loaded);

  return (
    <Panel title="Body systems" sheet={sheet}>
      <div className="mb-3">
        <BodySwitch />
      </div>
      <div className="mb-3">
        <div className="flex items-baseline justify-between text-[12.5px]">
          <span className="text-slate-300">Discovered this visit</span>
          <span className="font-mono text-slate-100">
            {found.length} / {total}
          </span>
        </div>
        <div aria-hidden className="mt-1.5 h-[3px] overflow-hidden rounded-full bg-white/10">
          <div className="h-full bg-accent-strong transition-[width] duration-500" style={{ width: `${(found.length / Math.max(total, 1)) * 100}%` }} />
        </div>
        <p className="mt-1.5 text-[12px] text-slate-500">Select a structure on the body, or here, to discover it.</p>
      </div>
      <ul className="flex flex-col gap-1">
        {systems.map((s) => {
          const open = current === s.id;
          const done = s.bases.filter((b) => found.includes(b)).length;
          return (
            <li key={s.id}>
              <button
                type="button"
                aria-expanded={open}
                onClick={() => (open && !selected ? scope.body() : scope.system(s.id))}
                className={`flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-left transition-colors ${open ? "bg-white/[0.06]" : "hover:bg-white/[0.04]"}`}
              >
                <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: s.color }} />
                <span className="flex-1 text-[13.5px] text-slate-100">{s.name}</span>
                <span className="font-mono text-[11px] text-slate-500">
                  {done}/{s.bases.length}
                </span>
                <ChevronRight size={14} className={`text-slate-500 transition-transform ${open ? "rotate-90" : ""}`} />
              </button>
              {open && (
                <ul className="mb-1 ml-5 mt-0.5 flex flex-col border-l border-line pl-2">
                  {s.bases.map((b) => {
                    const id = memberOf(b, loaded)!;
                    const on = selected ? baseOf(selected) === b : false;
                    return (
                      <li key={b}>
                        <button
                          type="button"
                          aria-current={on || undefined}
                          onClick={() => scope.structure(id)}
                          className={`flex w-full items-center gap-2 rounded-control px-2 py-1.5 text-left text-[13px] transition-colors ${on ? "text-cyan-50" : "text-slate-300 hover:text-slate-50"}`}
                        >
                          <span className="flex-1">{baseName(id)}</span>
                          {found.includes(b) && <Check size={13} aria-label="Discovered" className="text-accent" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      {missing.length > 0 && <p className="mt-3 text-[12px] leading-snug text-slate-500">Not in this model: the {missing.join(", ")} system{missing.length > 1 ? "s" : ""}.</p>}
    </Panel>
  );
}
