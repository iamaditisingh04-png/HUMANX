"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Eye, EyeOff, Layers, ScanLine } from "lucide-react";
import { confirmAction } from "@/components/ui/confirm";
import { Odometer } from "@/components/ui/motion/numbers";
import { toast } from "@/components/ui/toast";
import { ORGANS } from "@/data/organs";
import { ease } from "@/lib/motion";
import { useAnatomyStore } from "@/lib/store";
import { LAYERS, membersOf, type LayerDef } from "../layers";
import { stageAlpha, useLabStore } from "../labStore";

const kicker = "font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500";

/** Skin-to-organs layer list: visibility, transparency, "only this layer", and each layer's structures. */
export function LayerPanel() {
  const loadedIds = useAnatomyStore((s) => s.loadedIds);
  const staging = useLabStore((s) => s.staging);
  const hidden = useLabStore((s) => s.dissection.hidden);
  const { peel } = useLabStore.getState();
  const remaining = LAYERS.filter((l) => membersOf(l.id, loadedIds).some((id) => !hidden.has(id)));
  const next = remaining.length > 1 ? remaining[0] : null;

  return (
    <section aria-label="Anatomical layers">
      <div className="mb-2 flex items-center justify-between px-1">
        <p className={kicker}>Layers, outside in</p>
        <Layers size={12} className="text-slate-600" />
      </div>
      {/* A guided step or a question controls the view, so the layer switches pause with it. */}
      <fieldset disabled={!!staging} className="flex flex-col gap-1 disabled:opacity-60">
        <legend className="sr-only">Layer visibility</legend>
        <ul className="flex flex-col gap-1">
          {LAYERS.map((l) => (
            <LayerRow key={l.id} layer={l} members={membersOf(l.id, loadedIds)} loading={!loadedIds.length} />
          ))}
        </ul>
        <button
          type="button"
          onClick={peel}
          disabled={!next}
          className="mt-2 flex h-9 items-center justify-center gap-2 rounded-control border border-accent/30 bg-accent-soft text-[12px] text-cyan-50 transition-colors hover:border-accent/60 disabled:cursor-not-allowed disabled:border-line disabled:bg-transparent disabled:text-slate-600"
        >
          <ScanLine size={13} />
          {next ? `Remove next layer: ${next.name.toLowerCase()}` : !loadedIds.length ? "Loading layers" : "Deepest layer reached. Use Reveal all to start again"}
        </button>
      </fieldset>
      {staging && <p className="mt-2 px-1 text-[11px] leading-snug text-amber-100/60">The view is set by the guide or question. Pause or close it to use the layers.</p>}
    </section>
  );
}

function LayerRow({ layer, members, loading }: { layer: LayerDef; members: string[]; loading: boolean }) {
  const variant = useAnatomyStore((s) => s.variant);
  const [open, setOpen] = useState(false);
  const lab = useLabStore();
  const selectedId = useAnatomyStore((s) => s.selectedId);
  const available = members.length > 0;
  const shown = members.filter((id) => stageAlpha(id, lab) > 0).length;
  const alpha = available ? Math.min(...members.map((id) => lab.dissection.alpha[id] ?? 1)) : 1;
  const on = shown > 0;

  return (
    <li className={`rounded-control border transition-colors ${open ? "border-line-strong bg-white/[0.02]" : "border-line"}`}>
      <div className="flex items-center gap-2 px-2 py-0.5">
        <span className="h-6 w-[3px] shrink-0 rounded-full transition-opacity" style={{ background: layer.color, opacity: on ? 1 : 0.2 }} />
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-h-9 min-w-0 flex-1 items-center gap-2 text-left">
          <span className="font-mono text-[10.5px] tabular-nums text-slate-600">{layer.index}</span>
          <span className={`min-w-0 flex-1 truncate text-[12.5px] ${on ? "text-slate-100" : "text-slate-500"}`}>{layer.name}</span>
          <span className="font-mono text-[10.5px] tabular-nums text-slate-500">{available ? `${shown}/${members.length}` : loading ? "loading" : "not modelled"}</span>
          <motion.span animate={{ rotate: open ? 180 : 0 }} className="text-slate-600">
            <ChevronDown size={12} />
          </motion.span>
        </button>
        {available && (
          <button
            type="button"
            aria-label={on ? `Hide layer: ${layer.name}` : `Show layer: ${layer.name}`}
            title={on ? "Hide layer" : "Show layer"}
            onClick={() => (on ? lab.hide(members) : lab.reveal(members))}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-control text-slate-400 hover:bg-white/[0.06] hover:text-slate-100"
          >
            {on ? <Eye size={13} /> : <EyeOff size={13} />}
          </button>
        )}
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: ease.out }}
            className="overflow-hidden"
          >
            <div className="flex flex-col gap-2.5 px-3 pb-3 pt-1">
              <p className="text-[11px] leading-snug text-slate-500">{(variant === "female" && layer.female) || layer.coverage}</p>
              {available && (
                <>
                  <label className="flex items-center gap-2 text-[11px] text-slate-400">
                    <span className="w-14 shrink-0">Opacity</span>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      value={Math.round(alpha * 100)}
                      aria-label={`${layer.name} opacity`}
                      // One undo step per drag: the state before it is recorded when the drag starts.
                      onPointerDown={() => lab.setAlpha(members, alpha, true)}
                      onKeyDown={(e) => e.key.startsWith("Arrow") && !e.repeat && lab.setAlpha(members, alpha, true)}
                      onChange={(e) => lab.setAlpha(members, Number(e.target.value) / 100, false)}
                      className="hx-range min-w-0 flex-1"
                    />
                    <span className="w-8 text-right font-mono text-[10.5px] tabular-nums">{Math.round(alpha * 100)}%</span>
                  </label>
                  <button type="button" onClick={() => lab.soloLayer(layer.id)} className="self-start text-[11.5px] text-cyan-200/80 hover:text-cyan-100">
                    Show only this layer
                  </button>
                  <ul className="flex flex-col">
                    {members.map((id) => {
                      const visible = stageAlpha(id, lab) > 0;
                      return (
                        <li key={id} className="flex items-center">
                          <button
                            type="button"
                            onClick={() => {
                              const a = useAnatomyStore.getState();
                              a.select(id);
                              if (visible) a.sendCamera({ type: "focus", organId: id });
                            }}
                            className={`min-w-0 flex-1 truncate rounded-control px-1.5 py-1 text-left text-[12px] transition-colors hover:bg-white/[0.04] ${
                              selectedId === id ? "text-cyan-100" : visible ? "text-slate-300" : "text-slate-600"
                            }`}
                          >
                            {ORGANS[id].name}
                          </button>
                          <button
                            type="button"
                            aria-label={visible ? `Hide ${ORGANS[id].name}` : `Show ${ORGANS[id].name}`}
                            onClick={() => (visible ? lab.hide([id]) : lab.reveal([id]))}
                            className="grid h-6 w-7 place-items-center text-slate-600 hover:text-slate-200"
                          >
                            {visible ? <Eye size={11} /> : <EyeOff size={11} />}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

/** How much of the model the student has examined, plus guides finished and answers. */
export function ProgressPanel() {
  const loadedIds = useAnatomyStore((s) => s.loadedIds);
  const p = useLabStore((s) => s.progress);
  const examined = p.examined.filter((id) => loadedIds.includes(id)).length;
  const total = loadedIds.length;
  const pct = total ? (examined / total) * 100 : 0;
  const any = p.examined.length + p.completed.length + p.answered + Object.keys(p.guides).length > 0;
  return (
    <section aria-label="Dissection progress" className="rounded-card border border-line bg-ink-900/60 p-3">
      <div className="flex items-center justify-between">
        <p className={kicker}>Progress</p>
        {any && (
          <button type="button" onClick={async () => {
              const ok = await confirmAction({
                title: "Clear dissection progress?",
                body: "Examined structures, finished guides and quiz answers on this device will be removed. This can't be undone.",
                confirm: "Clear progress",
              });
              if (!ok) return;
              useLabStore.getState().resetProgress();
              toast("Progress cleared", { tone: "info" });
            }} className="text-[11.5px] text-slate-500 hover:text-red-200">
            Clear
          </button>
        )}
      </div>
      <p className="mt-1.5 text-[12.5px] text-slate-200">
        <Odometer value={examined} className="font-display text-[20px] text-medical" />
        <span className="text-slate-500"> / {total || "–"}</span> structures examined
      </p>
      <div className="mt-2 h-[3px] overflow-hidden rounded-full bg-white/[0.07]" role="progressbar" aria-label="Structures examined" aria-valuemin={0} aria-valuemax={total} aria-valuenow={examined}>
        <motion.div className="h-full rounded-full bg-accent" animate={{ width: `${pct}%` }} transition={{ duration: 0.5, ease: ease.out }} />
      </div>
      <dl className="mt-2.5 grid grid-cols-2 gap-2 text-[11px] text-slate-500">
        <div>
          <dt className="inline">Guides finished: </dt>
          <dd className="inline tabular-nums text-slate-300">{p.completed.length}</dd>
        </div>
        <div>
          <dt className="inline">Correct: </dt>
          <dd className="inline tabular-nums text-slate-300">
            {p.correct}/{p.answered}
          </dd>
        </div>
      </dl>
    </section>
  );
}
