"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MaskReveal } from "@/components/ui/motion/MaskReveal";
import { CrossfadeIcon } from "@/components/ui/motion/CrossfadeIcon";
import { PulseRing, usePulseKey } from "@/components/ui/motion/Pulse";
import { useRubberBand } from "@/components/ui/motion/useRubberBand";
import { ease, revealItem, spring, stagger } from "@/lib/motion";
import { Bookmark, BookmarkCheck, ChevronDown, Crosshair, Eye, EyeOff, Focus, MousePointerClick, Sparkles, X } from "lucide-react";
import { getOrgan, ORGANS } from "@/data/organs";
import { SYSTEM_BY_ID } from "@/data/systems";
import { diseasesFor } from "@/data/diseases";
import { getProfile } from "@/data/diseaseProfiles";
import Link from "next/link";
import { baseOf } from "@/data/topics";
import { useTutorStore } from "@/features/ai-tutor/tutorStore";
import { useLearningStore } from "@/features/learning/learningStore";
import { useAnatomyStore } from "@/lib/store";
import { useScrollMemory } from "@/lib/useScrollMemory";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/feedback";
import { AcrossHumanx } from "@/components/anatomy/AcrossHumanx";
import { ExternalReferences } from "./ExternalReferences";

function Action({ icon, label, onClick, active }: { icon: typeof Eye; label: string; onClick: () => void; active?: boolean }) {
  const pulse = usePulseKey(active);
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      whileTap={{ scale: 0.94 }}
      transition={spring.snap}
      className={`relative flex h-9 flex-1 items-center justify-center gap-1.5 rounded-control border text-[11.5px] transition-colors duration-200 ${
        active
          ? "border-accent/50 bg-accent-soft text-cyan-50 shadow-[0_0_18px_-6px_rgba(101,214,232,0.6)]"
          : "border-line text-slate-400 hover:border-line-strong hover:bg-white/[0.04] hover:text-slate-100"
      }`}
    >
      <CrossfadeIcon icon={icon} size={13} strokeWidth={1.75} />
      <span className="grid [&>*]:col-start-1 [&>*]:row-start-1">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={label}
            initial={{ opacity: 0, y: 6, filter: "blur(3px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -6, filter: "blur(3px)" }}
            transition={{ duration: 0.2, ease: ease.out }}
          >
            {label}
          </motion.span>
        </AnimatePresence>
      </span>
      <PulseRing trigger={pulse} className="rounded-control" />
    </motion.button>
  );
}

function Section({ title, children, count }: { title: string; children: React.ReactNode; count?: number }) {
  return (
    <motion.section variants={revealItem} className="border-t border-line px-4 py-3.5">
      <h4 className="section-label mb-2.5 flex items-center justify-between">
        {title}
        {count !== undefined && <span className="tabular-nums text-slate-600">{count}</span>}
      </h4>
      {children}
    </motion.section>
  );
}

function DiseaseItem({ id, name, category, summary }: { id: string; name: string; category: string; summary: string }) {
  const [open, setOpen] = useState(false);
  return (
    <motion.li
      layout
      transition={spring.soft}
      className={`-mx-2 rounded-control border px-2 transition-colors duration-300 ${open ? "my-1 border-line-strong bg-white/[0.03]" : "border-transparent"}`}
    >
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-2 py-2 text-left">
        <span className={`flex-1 text-[12.5px] transition-colors ${open ? "text-slate-50" : "text-slate-300"}`}>{name}</span>
        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-600">{category}</span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={spring.snap} className="text-slate-600">
          <ChevronDown size={12} />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.p
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: ease.out }}
            className="overflow-hidden pb-2.5 text-[12px] leading-relaxed text-slate-400"
          >
            {summary}
            {getProfile(id) && (
              <Link href={`/diseases?id=${id}`} className="mt-1 block text-[11.5px] text-accent hover:text-slate-100">
                Open in the Pathology Lab →
              </Link>
            )}
          </motion.p>
        )}
      </AnimatePresence>
    </motion.li>
  );
}

export function OrganInfoPanel() {
  const selectedId = useAnatomyStore((s) => s.selectedId);
  const isolatedId = useAnatomyStore((s) => s.isolatedId);
  const hiddenIds = useAnatomyStore((s) => s.hiddenIds);
  const loadedIds = useAnatomyStore((s) => s.loadedIds);
  const { select, isolate, toggleHidden, sendCamera } = useAnatomyStore.getState();

  const organ = getOrgan(selectedId);
  const bookmarked = useLearningStore((s) => !!selectedId && s.bookmarks.includes(baseOf(selectedId)));
  const system = organ ? SYSTEM_BY_ID[organ.system] : null;
  const isHidden = selectedId ? hiddenIds.has(selectedId) : false;
  const isIsolated = !!selectedId && isolatedId === selectedId;
  const diseases = organ ? diseasesFor(organ.id) : [];
  const related = organ ? organ.related.filter((id) => ORGANS[id]) : [];

  const goTo = (id: string) => {
    select(id);
    sendCamera({ type: "focus", organId: id });
  };

  const scrollRef = useRef<HTMLElement>(null);
  const bandY = useRubberBand(scrollRef);
  useScrollMemory(scrollRef, `inspector-${selectedId ?? "none"}`);

  return (
    <aside ref={scrollRef} className="panel thin-scroll relative z-10 flex w-full shrink-0 flex-col border-line max-lg:order-2 max-lg:border-t lg:w-[312px] lg:overflow-y-auto lg:border-l" aria-label="Structure inspector">
      {/* Layered light: the selected system's colour glows faintly behind the header. */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-56"
        initial={false}
        animate={{ opacity: system ? 1 : 0 }}
        transition={{ duration: 0.8, ease: ease.out }}
        style={{ background: `radial-gradient(120% 80% at 20% 0%, ${system?.color ?? "#65d6e8"}22, transparent 70%)` }}
      />
      <motion.div style={{ y: bandY }} className="relative flex flex-col">
      <div className="flex h-10 shrink-0 items-center justify-between px-4">
        <h2 className="section-label">Inspector</h2>
        {selectedId && (
          <button type="button" onClick={() => select(null)} aria-label="Clear selection" className="text-slate-600 hover:text-slate-300">
            <X size={14} />
          </button>
        )}
      </div>

      <AnimatePresence mode="wait">
        {!selectedId ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="mx-4 mt-2 border-t border-line pt-2"
          >
            <EmptyState
              icon={MousePointerClick}
              title="Choose a structure to study"
              action={
                <Button size="sm" disabled={!loadedIds.includes("heart")} onClick={() => goTo("heart")}>
                  Start with the heart
                </Button>
              }
            >
              Click the model, or pick from the systems list. Its anatomy, neighbours and clinical relevance appear here.
            </EmptyState>
          </motion.div>
        ) : (
          <motion.div
            key={selectedId}
            variants={stagger(0.05, 0.18)}
            initial="hidden"
            animate="show"
            exit={{ opacity: 0, filter: "blur(4px)", transition: { duration: 0.16 } }}
          >
            <div className="px-4 pb-4">
              {system && organ && (
                <motion.p
                  className="mb-2 flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-slate-500"
                  initial={{ clipPath: "inset(0 100% 0 0)" }}
                  animate={{ clipPath: "inset(0 0% 0 0)" }}
                  transition={{ duration: 0.5, ease: ease.out }}
                >
                  <span className="h-[6px] w-[6px] rounded-[1px]" style={{ background: system.color }} />
                  {system.name} <span className="text-slate-700">/</span> {organ.region}
                </motion.p>
              )}
              <MaskReveal
                as="h3"
                text={organ?.name ?? selectedId}
                step={0.06}
                className="block font-display text-[28px] font-normal leading-[1.05] tracking-[-0.02em] text-medical"
              />
              {organ && (
                <motion.p variants={revealItem} className="mt-2.5 text-[12.5px] leading-relaxed text-slate-400">
                  {organ.description}
                </motion.p>
              )}

              <motion.div variants={revealItem} className="mt-4 flex gap-1.5">
                <Action icon={Focus} label="Focus" onClick={() => sendCamera({ type: "focus", organId: selectedId })} />
                <Action icon={Crosshair} label={isIsolated ? "Exit" : "Isolate"} active={isIsolated} onClick={() => isolate(isIsolated ? null : selectedId)} />
                <Action icon={isHidden ? Eye : EyeOff} label={isHidden ? "Show" : "Hide"} active={isHidden} onClick={() => toggleHidden(selectedId)} />
              </motion.div>
              {organ && (
                <motion.div variants={revealItem} className="mt-1.5 flex gap-1.5">
                  <Action icon={Sparkles} label="Ask about it" onClick={() => useTutorStore.getState().setOpen(true)} />
                  <Action icon={bookmarked ? BookmarkCheck : Bookmark} label={bookmarked ? "Bookmarked" : "Bookmark"} active={bookmarked} onClick={() => useLearningStore.getState().toggleBookmark(baseOf(selectedId))} />
                </motion.div>
              )}
            </div>

            {organ ? (
              <>
                <Section title="Classification">
                  <dl className="grid grid-cols-[88px_1fr] gap-y-1.5 text-[12px]">
                    <dt className="text-slate-500">System</dt>
                    <dd className="text-slate-300">{system?.name}</dd>
                    <dt className="text-slate-500">Type</dt>
                    <dd className="text-slate-300">{organ.kind}</dd>
                    <dt className="text-slate-500">Region</dt>
                    <dd className="text-slate-300">{organ.region}</dd>
                  </dl>
                </Section>

                <Section title="Location">
                  <p className="text-[12.5px] leading-relaxed text-slate-300">{organ.location}</p>
                </Section>

                <Section title="Functions">
                  <ul className="flex flex-col gap-1.5">
                    {organ.functions.map((f) => (
                      <li key={f} className="flex gap-2.5 text-[12.5px] leading-snug text-slate-300">
                        <span className="mt-[7px] h-px w-2 shrink-0 bg-accent" />
                        {f}
                      </li>
                    ))}
                  </ul>
                </Section>

                <Section title="Study it across HUMANX">
                  <AcrossHumanx organId={organ.id} world="explorer" path="/explorer" query={`focus=${organ.id}`} />
                </Section>

                {related.length > 0 && (
                  <Section title="Related structures" count={related.length}>
                    <div className="flex flex-wrap gap-1.5">
                      {related.map((id) => {
                        const available = loadedIds.includes(id);
                        return (
                          <motion.button
                            key={id}
                            type="button"
                            disabled={!available}
                            whileTap={available ? { scale: 0.93 } : undefined}
                            transition={spring.snap}
                            onClick={() => goTo(id)}
                            title={available ? `Select ${ORGANS[id].name}` : "Not in the current model"}
                            className="rounded-xs border border-line px-2 py-1 text-[11.5px] text-slate-400 transition-colors hover:border-accent/40 hover:text-slate-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line disabled:hover:text-slate-400"
                          >
                            {ORGANS[id].name}
                          </motion.button>
                        );
                      })}
                    </div>
                  </Section>
                )}

                <Section title="Clinical relevance" count={diseases.length}>
                  {diseases.length ? (
                    <>
                      <ul>
                        {diseases.map((d) => (
                          <DiseaseItem key={d.id} id={d.id} name={d.name} category={d.category} summary={d.summary} />
                        ))}
                      </ul>
                      <p className="mt-2.5 text-[10.5px] leading-relaxed text-slate-600">Educational overview only — not medical advice.</p>
                    </>
                  ) : (
                    <p className="text-[12px] text-slate-500">No conditions catalogued yet.</p>
                  )}
                </Section>

                <Section title="Medical references">
                  <ExternalReferences organId={organ.id} />
                  <p className="mt-3 text-[10.5px] leading-relaxed text-slate-600">
                    Live results from the U.S. National Library of Medicine. Educational use only — not medical advice.
                  </p>
                </Section>
              </>
            ) : (
              <p className="px-4 text-[12px] text-slate-500">No reference data for this mesh yet.</p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      </motion.div>
    </aside>
  );
}
