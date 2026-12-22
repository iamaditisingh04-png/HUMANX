"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Clock, KeyRound, Lock, Sparkles } from "lucide-react";
import { STATUS_LABEL, WORLDS, type World } from "@/data/worlds";
import { CrossfadeIcon } from "@/components/ui/motion/CrossfadeIcon";
import { ease, spring } from "@/lib/motion";
import { useHubStore } from "./hubStore";

/** Works for mouse and keyboard activation alike. */
export const centerOf = (el: Element): [number, number] => {
  const r = el.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
};

const STATUS_ICON = { available: Sparkles, setup: KeyRound, partial: Clock, planned: Lock } as const;

export function StatusTag({ world }: { world: World }) {
  const Icon = STATUS_ICON[world.status];
  const tone =
    world.status === "available"
      ? "border-cyan-200/25 text-cyan-100/90"
      : world.status === "partial" || world.status === "setup"
        ? "border-amber-200/20 text-amber-100/75"
        : "border-white/10 text-slate-500";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-[3px] font-mono text-[10px] uppercase tracking-[0.14em] ${tone}`}>
      <Icon size={10} strokeWidth={1.8} />
      {STATUS_LABEL[world.status]}
    </span>
  );
}

/**
 * The seven worlds as an index. A row expands in place (hover, keyboard focus or tap) to show
 * what exists today and how to enter; hovering also previews the world on the central model.
 */
export function WorldIndex({
  onEnter,
  reveal,
}: {
  onEnter: (world: World, href: string, origin: [number, number]) => void;
  reveal: boolean;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const setHoveredWorld = useHubStore((s) => s.setHoveredWorld);

  const intent = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(intent.current), []);

  const activate = (id: string | null) => {
    clearTimeout(intent.current);
    setOpen(id);
    setHoveredWorld(id);
  };
  /** Hover intent: rows open only when the pointer rests, so sweeping across the list doesn't make it jump. */
  const hoverIntent = (id: string) => {
    clearTimeout(intent.current);
    intent.current = setTimeout(() => activate(id), 140);
  };

  return (
    <nav aria-label="HUMANX worlds" onMouseLeave={() => activate(null)}>
      <p className="mb-3 flex items-center justify-between font-mono text-[10.5px] uppercase tracking-[0.24em] text-slate-500">
        <span>{WORLDS.length} worlds</span>
        <span className="text-slate-600">{WORLDS.filter((w) => w.status === "available").length} open here</span>
      </p>
      <ul className="flex flex-col gap-1">
        {WORLDS.map((w, i) => {
          const isOpen = open === w.id;
          const planned = w.status === "planned";
          return (
            <motion.li
              key={w.id}
              layout
              initial={{ opacity: 0, x: 24, clipPath: "inset(0 0 0 100%)" }}
              animate={reveal ? { opacity: 1, x: 0, clipPath: "inset(0 0 0 0%)" } : undefined}
              transition={{ duration: 0.7, ease: ease.out, delay: 0.06 * i, layout: spring.soft }}
              onMouseEnter={() => hoverIntent(w.id)}
              className={`group relative overflow-hidden rounded-card border transition-colors duration-300 ${
                isOpen ? "border-white/10 bg-[rgba(16,22,36,0.82)] backdrop-blur-md" : "border-transparent hover:bg-white/[0.02]"
              }`}
              style={{ ["--w" as string]: w.accent }}
            >
              {/* Signature accent: a light edge and glow in the world's own colour. */}
              <span
                aria-hidden
                className="absolute inset-y-2 left-0 w-[2px] origin-center rounded-full transition-transform duration-500"
                style={{ background: w.accent, transform: `scaleY(${isOpen ? 1 : 0.25})`, opacity: planned ? 0.45 : 0.9 }}
              />
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 transition-opacity duration-500"
                style={{ background: `radial-gradient(120% 90% at 0% 0%, ${w.accent}1f, transparent 60%)`, opacity: isOpen ? 1 : 0 }}
              />

              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`world-${w.id}`}
                onFocus={() => activate(w.id)}
                // Hover or focus has already opened the row, so a click must not close it again.
                onClick={() => activate(w.id)}
                className="relative flex w-full items-center gap-3 px-4 py-3 text-left"
              >
                <span className="font-mono text-[10.5px] tabular-nums tracking-[0.14em] text-slate-500">{w.index}</span>
                <span
                  className={`flex-1 font-display text-[17px] font-light tracking-[-0.01em] transition-colors duration-300 ${
                    planned ? "text-slate-400" : "text-slate-100"
                  } ${isOpen ? "text-white" : ""}`}
                >
                  {w.title}
                </span>
                <StatusTag world={w} />
              </button>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    id={`world-${w.id}`}
                    key="body"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.35, ease: ease.out }}
                    className="relative overflow-hidden"
                  >
                    <div className="px-4 pb-4 pl-[52px]">
                      <p className="text-[13px] leading-relaxed text-slate-200">{w.description}</p>
                      <p className="mt-2 text-[11.5px] leading-relaxed text-slate-400">{w.today}</p>
                      {w.entry ? (
                        <div className="mt-3.5 flex flex-wrap items-center gap-2">
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.95 }}
                            transition={spring.snap}
                            onClick={(e) => onEnter(w, w.entry!.href, centerOf(e.currentTarget))}
                            className="group/btn inline-flex h-10 items-center gap-2 rounded-card px-4 text-[12.5px] font-medium text-[#071019] transition-[filter] hover:brightness-110"
                            style={{ background: w.accent }}
                          >
                            {w.entry.label}
                            <CrossfadeIcon icon={ArrowRight} size={14} strokeWidth={2} className="transition-transform duration-300 group-hover/btn:translate-x-0.5" />
                          </motion.button>
                          {w.secondary && (
                            <button
                              type="button"
                              onClick={(e) => onEnter(w, w.secondary!.href, centerOf(e.currentTarget))}
                              className="inline-flex h-10 items-center gap-1 rounded-card border border-white/10 px-3 text-[12px] text-slate-300 transition-colors hover:border-white/20 hover:text-white"
                            >
                              {w.secondary.label} <ArrowUpRight size={12} />
                            </button>
                          )}
                        </div>
                      ) : (
                        <p className="mt-3 inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-slate-500">
                          <Lock size={11} /> Not yet available — no entry
                        </p>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.li>
          );
        })}
      </ul>
    </nav>
  );
}
