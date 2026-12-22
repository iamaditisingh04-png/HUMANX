"use client";

import Link from "next/link";
import { ChevronRight, CircleHelp, EyeOff, LogOut } from "lucide-react";
import { ORGANS } from "@/data/organs";
import { SYSTEM_BY_ID } from "@/data/systems";
import { useGuideStore } from "@/features/tour-guide/guideStore";
import { useAnatomyStore } from "@/lib/store";
import { useImmersiveStore } from "../immersiveStore";
import type { Origin } from "../routes";
import { scope } from "../scope";

/** Where you are (body › system › structure, each a step back) and the way out. */
export function TopBar({ origin, onHelp }: { origin: Origin; onHelp: () => void }) {
  const selected = useAnatomyStore((s) => s.selectedId);
  const system = useImmersiveStore((s) => s.system);
  const crumb = "rounded-xs px-1.5 py-1 transition-colors hover:text-slate-50";
  // A tour still running goes back with the student, at the step they reached.
  const tour = useGuideStore((s) => (s.active ? `${s.tourId}:${s.step}` : null));
  let back = origin.href;
  if (tour && origin.path === "/explorer") {
    const [id, step] = tour.split(":");
    const url = new URL(origin.href, "http://humanx.local");
    url.searchParams.set("tour", id);
    url.searchParams.set("step", step);
    back = url.pathname + url.search;
  }
  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 sm:p-4">
      <div className="pointer-events-auto flex min-w-0 items-center gap-3">
        <span className="hidden font-mono text-[11px] uppercase tracking-[0.32em] text-slate-300 sm:inline">HUMANX</span>
        <nav aria-label="Where you are" className="glass flex min-w-0 items-center rounded-control px-1.5 py-0.5 text-[12.5px] text-slate-400">
          <button type="button" className={crumb} onClick={() => scope.body()} aria-current={!system && !selected ? "location" : undefined}>
            Body
          </button>
          {system && (
            <>
              <ChevronRight size={12} aria-hidden />
              <button type="button" className={`${crumb} truncate`} onClick={() => scope.system(system)} aria-current={!selected ? "location" : undefined}>
                {SYSTEM_BY_ID[system].name}
              </button>
            </>
          )}
          {selected && ORGANS[selected] && (
            <>
              <ChevronRight size={12} aria-hidden />
              <span className="truncate px-1.5 py-1 text-slate-100" aria-current="location">
                {ORGANS[selected].name}
              </span>
            </>
          )}
        </nav>
      </div>
      <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
        <button type="button" onClick={onHelp} aria-label="How to move (?)" title="How to move (?)" className="glass grid h-9 w-9 place-items-center rounded-control text-slate-300 hover:text-slate-50">
          <CircleHelp size={16} />
        </button>
        <button type="button" onClick={() => useImmersiveStore.getState().set({ quiet: true })} aria-label="Hide the interface (H)" title="Hide the interface (H)" className="glass grid h-9 w-9 place-items-center rounded-control text-slate-300 hover:text-slate-50">
          <EyeOff size={16} />
        </button>
        <Link href={back} className="glass inline-flex h-9 items-center gap-1.5 rounded-control px-3 text-[12.5px] text-slate-200 hover:text-slate-50">
          <LogOut size={14} />
          <span>
            Leave<span className="hidden sm:inline"> to {origin.title}</span>
          </span>
        </Link>
      </div>
    </header>
  );
}
