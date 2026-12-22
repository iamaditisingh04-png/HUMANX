"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Focus, GitCompareArrows, ListChecks, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ORGANS } from "@/data/organs";
import { SYSTEM_BY_ID } from "@/data/systems";
import { baseName, baseOf } from "@/data/topics";
import { notesFor } from "@/features/dissection/content/structures";
import { useTutorStore } from "@/features/ai-tutor/tutorStore";
import { useLearningStore } from "@/features/learning/learningStore";
import { useAnatomyStore } from "@/lib/store";
import { ease } from "@/lib/motion";
import { checkFor } from "../check";
import { useImmersiveStore } from "../immersiveStore";
import { PAIRS } from "../spatial";

/** A partner worth comparing with: a listed pair, else the other side, else a related structure. */
function partnerOf(id: string, loaded: string[]): string | null {
  const pair = PAIRS.find((p) => p.a === id || p.b === id);
  if (pair) return pair.a === id ? pair.b : pair.a;
  const other = id.endsWith("_left") ? id.replace(/_left$/, "_right") : id.endsWith("_right") ? id.replace(/_right$/, "_left") : null;
  if (other && loaded.includes(other)) return other;
  return ORGANS[id]?.related.find((r) => loaded.includes(r) && r !== "skin") ?? null;
}

/** What the selected structure is, where it sits and what it does, from HUMANX's sourced notes. */
export function InfoCard({ sheet }: { sheet: boolean }) {
  const id = useAnatomyStore((s) => s.selectedId);
  const loaded = useAnatomyStore((s) => s.loadedIds);
  const alone = useImmersiveStore((s) => s.alone);
  const tool = useImmersiveStore((s) => s.tool);
  const level = useLearningStore((s) => s.level);
  const organ = id ? ORGANS[id] : null;
  const notes = id ? notesFor(id) : null;
  const show = organ && notes && tool !== "compare" && tool !== "check";

  const focusMode = () => {
    const next = !alone;
    useImmersiveStore.getState().set({ alone: next });
    useAnatomyStore.getState().isolate(next ? id : null);
    if (id) useAnatomyStore.getState().sendCamera({ type: "focus", organId: id });
  };
  const partner = id ? partnerOf(id, loaded) : null;

  return (
    <AnimatePresence>
      {show && (
        <motion.section
          key={id}
          aria-label={`${organ.name}: details`}
          initial={{ opacity: 0, x: sheet ? 0 : 18, y: sheet ? 18 : 0 }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          exit={{ opacity: 0, x: sheet ? 0 : 12, y: sheet ? 12 : 0 }}
          transition={{ duration: 0.35, ease: ease.out }}
          className={`glass thin-scroll pointer-events-auto absolute overflow-y-auto rounded-card p-4 shadow-overlay ${
            sheet ? "inset-x-2 bottom-[84px] max-h-[42vh]" : "right-4 top-16 max-h-[calc(100%-10rem)] w-[340px]"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.14em]" style={{ color: SYSTEM_BY_ID[organ.system].color }}>
                {SYSTEM_BY_ID[organ.system].name} · {organ.region}
              </p>
              <h2 className="mt-1 font-display text-[22px] leading-tight text-medical">{organ.name}</h2>
              <p className="text-[12.5px] text-slate-400">{organ.kind}</p>
            </div>
            <button type="button" aria-label="Close details" onClick={() => useAnatomyStore.getState().select(null)} className="grid h-8 w-8 shrink-0 place-items-center rounded-control text-slate-400 hover:bg-white/5 hover:text-slate-100">
              <X size={15} />
            </button>
          </div>

          <p className="mt-3 text-[13.5px] leading-relaxed text-slate-200">{level === "advanced" ? notes.advanced : notes.beginner}</p>
          <dl className="mt-3 flex flex-col gap-2.5 text-[13px] leading-relaxed">
            <div>
              <dt className="text-[11.5px] uppercase tracking-[0.1em] text-slate-500">Where it is</dt>
              <dd className="text-slate-300">{organ.location}</dd>
            </div>
            <div>
              <dt className="text-[11.5px] uppercase tracking-[0.1em] text-slate-500">Around it</dt>
              <dd className="text-slate-300">{notes.relations}</dd>
            </div>
            <div>
              <dt className="text-[11.5px] uppercase tracking-[0.1em] text-slate-500">What it does</dt>
              <dd className="text-slate-300">{organ.functions.slice(0, 3).join(" · ")}</dd>
            </div>
          </dl>
          <p className="mt-3 rounded-control border border-line px-2.5 py-2 text-[12px] leading-snug text-slate-400">
            <span className="text-slate-300">In this model: </span>
            {notes.modelNote}
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" icon={Focus} onClick={focusMode} aria-label={alone ? "Show the rest of the body again" : `Show only the ${baseName(id!).toLowerCase()}`}>
              {alone ? "Show the body" : "Focus mode"}
            </Button>
            {partner && (
              <Button
                size="sm"
                icon={GitCompareArrows}
                onClick={() => {
                  useImmersiveStore.getState().setCompare({ a: id!, b: partner });
                  useImmersiveStore.getState().set({ tool: "compare" });
                }}
              >
                Compare with {baseName(partner).toLowerCase()}
              </Button>
            )}
            {checkFor(baseOf(id!), "probe").length > 0 && (
              <Button size="sm" icon={ListChecks} onClick={() => useImmersiveStore.getState().set({ tool: "check" })}>
                Check yourself
              </Button>
            )}
            <Button
              size="sm"
              variant="ai"
              icon={Sparkles}
              onClick={() => {
                useTutorStore.getState().setOpen(true);
              }}
            >
              Ask HUMANX
            </Button>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-line pt-2.5 text-[12.5px]">
            <Link className="inline-flex items-center gap-1 text-slate-300 hover:text-slate-50" href={`/explorer?focus=${id}`}>
              Body Explorer <ArrowUpRight size={12} />
            </Link>
            <Link className="inline-flex items-center gap-1 text-slate-300 hover:text-slate-50" href="/dissection">
              Dissection Lab <ArrowUpRight size={12} />
            </Link>
            <a className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-100" href={notes.source.url} target="_blank" rel="noreferrer">
              Source: {notes.source.title} <ArrowUpRight size={12} />
            </a>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
