"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CROSS_WORLD_TITLE, structureLinks, type CrossLink, type CrossWorld } from "@/lib/anatomy/crossWorld";

/**
 * "Study this structure elsewhere": every world with real content for it, keyed by its stable id.
 * Links carry a back link to the page the student is on.
 */
export function AcrossHumanx({ organId, world, path, query }: { organId: string; world: CrossWorld; path: string; query?: string }) {
  const [more, setMore] = useState(false);
  const groups = useMemo(() => {
    const by = new Map<CrossWorld, CrossLink[]>();
    for (const l of structureLinks(organId, { path, query, world })) by.set(l.world, [...(by.get(l.world) ?? []), l]);
    return [...by];
  }, [organId, world, path, query]);
  if (!groups.length) return null;
  const shown = more ? groups : groups.slice(0, 4);
  return (
    <div>
      <ul className="flex flex-col gap-2.5">
        {shown.map(([w, links]) => (
          <li key={w}>
            <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">{CROSS_WORLD_TITLE[w]}</p>
            <ul className="flex flex-col gap-0.5">
              {(more ? links : links.slice(0, 3)).map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="group -mx-1.5 flex items-start gap-2 rounded-xs px-1.5 py-1 hover:bg-white/[0.04]">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12.5px] leading-snug text-slate-200 group-hover:text-cyan-100">{l.label}</span>
                      <span className="block text-[11px] leading-snug text-slate-500">{l.detail}</span>
                    </span>
                    <ArrowRight size={12} className="mt-1 shrink-0 text-slate-600 group-hover:text-accent" aria-hidden />
                  </Link>
                </li>
              ))}
              {!more && links.length > 3 && <li className="px-1.5 text-[11px] text-slate-600">and {links.length - 3} more</li>}
            </ul>
          </li>
        ))}
      </ul>
      {(groups.length > 4 || groups.some(([, l]) => l.length > 3)) && (
        <button type="button" onClick={() => setMore(!more)} aria-expanded={more} className="mt-2 text-[11.5px] text-accent hover:text-slate-100">
          {more ? "Show less" : "Show everything"}
        </button>
      )}
    </div>
  );
}
