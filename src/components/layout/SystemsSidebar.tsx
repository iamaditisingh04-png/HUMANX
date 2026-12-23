"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CrossfadeIcon } from "@/components/ui/motion/CrossfadeIcon";
import { useRubberBand } from "@/components/ui/motion/useRubberBand";
import { ease, spring } from "@/lib/motion";
import { ChevronRight, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/feedback";
import { SearchField } from "@/components/ui/SearchField";
import { useScrollMemory } from "@/lib/useScrollMemory";
import { SYSTEMS } from "@/data/systems";
import { ORGANS } from "@/data/organs";
import { useAnatomyStore } from "@/lib/store";
import type { SystemId } from "@/types/anatomy";

function VisibilityButton({ hidden, label, onClick }: { hidden: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${hidden ? "Show" : "Hide"} ${label}`}
      aria-pressed={!hidden}
      title={hidden ? "Show" : "Hide"}
      className={`grid h-6 w-6 shrink-0 place-items-center rounded-xs transition-colors hover:bg-white/5 ${
        hidden ? "text-slate-600 hover:text-slate-300" : "text-slate-500 opacity-60 hover:text-slate-200 group-hover:opacity-100"
      }`}
    >
      <CrossfadeIcon icon={hidden ? EyeOff : Eye} size={13} strokeWidth={1.75} />
    </button>
  );
}

export function SystemsSidebar() {
  const loadedIds = useAnatomyStore((s) => s.loadedIds);
  const hiddenSystems = useAnatomyStore((s) => s.hiddenSystems);
  const hiddenIds = useAnatomyStore((s) => s.hiddenIds);
  const selectedId = useAnatomyStore((s) => s.selectedId);
  const { toggleSystem, toggleHidden } = useAnatomyStore.getState();
  const [open, setOpen] = useState<Set<SystemId>>(new Set());
  const [query, setQuery] = useState("");

  // Group the meshes present in the loaded model by anatomical system (alphabetical).
  const bySystem = useMemo(() => {
    const map = new Map<SystemId, string[]>();
    for (const id of loadedIds) {
      const sys = ORGANS[id]?.system;
      if (sys) map.set(sys, [...(map.get(sys) ?? []), id]);
    }
    for (const ids of map.values()) ids.sort((a, b) => ORGANS[a].name.localeCompare(ORGANS[b].name));
    return map;
  }, [loadedIds]);

  const q = query.trim().toLowerCase();
  const matches = (id: string) => {
    const o = ORGANS[id];
    return !q || o.name.toLowerCase().includes(q) || o.kind.toLowerCase().includes(q) || o.region.toLowerCase().includes(q);
  };
  const totalMatches = q ? loadedIds.filter((id) => ORGANS[id] && matches(id)).length : loadedIds.length;

  const toggleOpen = (id: SystemId) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const scrollRef = useRef<HTMLElement>(null);
  const bandY = useRubberBand(scrollRef);
  useScrollMemory(scrollRef, "explorer-systems");

  const selectOrgan = (id: string) => {
    const s = useAnatomyStore.getState();
    s.select(id);
    s.sendCamera({ type: "focus", organId: id });
  };

  return (
    <aside
      ref={scrollRef}
      data-receded={!!selectedId}
      className="panel thin-scroll hx-recede z-10 flex w-full shrink-0 flex-col border-line max-lg:order-3 max-lg:border-t lg:w-[264px] lg:overflow-y-auto lg:border-r"
      aria-label="Anatomical systems"
    >
      <div className="sticky top-0 z-10 border-b border-line bg-ink-900 px-3 pb-3 pt-3.5">
        <div className="mb-2.5 flex items-baseline justify-between px-1">
          <h2 className="section-label">Systems</h2>
          <span className="font-mono text-[10.5px] text-slate-600">{q ? `${totalMatches} found` : `${loadedIds.length} structures`}</span>
        </div>
        <SearchField label="Find a structure" value={query} onChange={setQuery} example="femur" />
        <Link href="/compare" className="mt-2 block px-1 text-[12px] text-cyan-200/80 hover:text-cyan-100 hover:underline">
          Compare female and male bodies
        </Link>
      </div>

      <motion.ul style={{ y: bandY }} className="flex flex-col py-1.5">
        {SYSTEMS.map((sys) => {
          const organs = (bySystem.get(sys.id) ?? []).filter(matches);
          const total = bySystem.get(sys.id)?.length ?? 0;
          if (q && organs.length === 0) return null;
          const isOpen = q ? true : open.has(sys.id);
          const hidden = hiddenSystems.has(sys.id);
          const empty = total === 0;
          return (
            <li key={sys.id}>
              <div className={`group flex items-center pr-2 transition-colors ${isOpen && !q ? "bg-white/[0.025]" : "hover:bg-white/[0.02]"}`}>
                <button
                  type="button"
                  onClick={() => toggleOpen(sys.id)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 py-[7px] pl-3 text-left"
                  aria-expanded={isOpen}
                  disabled={!!q}
                >
                  <motion.span animate={{ rotate: isOpen ? 90 : 0 }} transition={spring.snap} className="shrink-0 text-slate-600">
                    <ChevronRight size={12} />
                  </motion.span>
                  <span className="h-[7px] w-[7px] shrink-0 rounded-[1px]" style={{ background: sys.color, opacity: hidden || empty ? 0.35 : 0.9 }} />
                  <span className={`flex-1 truncate text-[12.5px] ${hidden || empty ? "text-slate-500" : "text-slate-200"}`}>{sys.name}</span>
                  <span className="font-mono text-[10.5px] tabular-nums text-slate-600">{empty ? "—" : total}</span>
                </button>
                {!empty && <VisibilityButton hidden={hidden} label={`${sys.name} system`} onClick={() => toggleSystem(sys.id)} />}
              </div>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.32, ease: ease.out }}
                    className="overflow-hidden"
                  >
                    {empty ? (
                      <p className="pb-2 pl-[42px] pr-3 text-[11px] leading-relaxed text-slate-600">Not in the current model.</p>
                    ) : (
                      <ul className="relative pb-1.5 before:absolute before:bottom-2 before:left-[22px] before:top-0 before:w-px before:bg-line">
                        {organs.map((id) => {
                          const sel = selectedId === id;
                          const off = hiddenIds.has(id);
                          return (
                            <li key={id} className="group flex items-center pr-2">
                              <button
                                type="button"
                                onClick={() => selectOrgan(id)}
                                aria-current={sel ? "true" : undefined}
                                className={`relative flex min-w-0 flex-1 items-center gap-2 py-[5px] pl-[42px] pr-1 text-left text-[12px] transition-colors ${
                                  sel ? "text-slate-50" : off ? "text-slate-600" : "text-slate-400 hover:text-slate-100"
                                }`}
                              >
                                {/* Shared marker: glides from the previous selection to the new one. */}
                                {sel && (
                                  <motion.span
                                    layoutId="hx-sidebar-selection"
                                    transition={spring.soft}
                                    className="absolute left-[21px] top-[calc(50%-6px)] h-3 w-[3px] rounded-full bg-accent-strong shadow-[0_0_10px_rgba(101,214,232,0.8)]"
                                  />
                                )}
                                <span className="truncate">{ORGANS[id].name}</span>
                              </button>
                              <VisibilityButton hidden={off} label={ORGANS[id].name} onClick={() => toggleHidden(id)} />
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
        {q && loadedIds.length > 0 && totalMatches === 0 && (
          <li className="px-4">
            <EmptyState title={`No structure matches “${query}”`} action={<Button size="sm" onClick={() => setQuery("")}>Show all structures</Button>}>
              Try an organ (heart), a region (thorax) or a type (bone). The model contains {loadedIds.length} structures.
            </EmptyState>
          </li>
        )}
      </motion.ul>
    </aside>
  );
}
