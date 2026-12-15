"use client";

import { getOrgan } from "@/data/organs";
import { SYSTEM_BY_ID } from "@/data/systems";
import { useAnatomyStore } from "@/lib/store";
import { labelElements, type LabelSlot } from "@/components/anatomy/StructureLabels";

/** Anatomical label with a leader line. Positioned each frame by <LabelTracker/>. */
function Label({ slot }: { slot: LabelSlot }) {
  const id = useAnatomyStore((s) => (slot === "selected" ? s.selectedId : s.hoveredId !== s.selectedId ? s.hoveredId : null));
  const organ = getOrgan(id);
  const system = organ ? SYSTEM_BY_ID[organ.system] : null;
  const strong = slot === "selected";

  return (
    <div
      ref={(el) => {
        labelElements[slot] = el;
      }}
      aria-hidden
      className="pointer-events-none absolute left-0 top-0 opacity-0 transition-opacity duration-150 will-change-transform"
    >
      {organ && (
        <>
          <span
            className={`absolute -left-[4px] -top-[4px] h-2 w-2 rounded-full border ${
              strong ? "border-cyan-100 bg-accent-strong shadow-[0_0_0_3px_rgba(58,166,201,0.2)]" : "border-slate-300/70 bg-slate-500/70"
            }`}
          />
          <svg className="absolute left-0 top-[-30px] overflow-visible" width="30" height="30">
            <path d="M0 30 L18 6 L30 6" fill="none" stroke={strong ? "rgba(125,200,225,0.8)" : "rgba(170,185,200,0.5)"} strokeWidth="1" />
          </svg>
          <div
            className={`absolute left-[32px] top-[-36px] whitespace-nowrap border-l px-2 py-[3px] ${
              strong ? "border-accent-strong bg-ink-950/85" : "border-slate-500/60 bg-ink-950/70"
            }`}
          >
            <div className={`text-[12px] font-medium leading-tight ${strong ? "text-slate-50" : "text-slate-300"}`}>{organ.name}</div>
            {strong && system && (
              <div className="mt-px font-mono text-[8.5px] uppercase leading-tight tracking-[0.16em] text-slate-400">
                {system.name} · {organ.kind}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function FloatingLabels() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <Label slot="hovered" />
      <Label slot="selected" />
    </div>
  );
}
