"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Info, X } from "lucide-react";
import { create } from "zustand";
import { spring } from "@/lib/motion";
import { CheckDraw } from "./motion/numbers";

interface Toast {
  id: number;
  tone: "success" | "info" | "error";
  text: string;
  action?: { label: string; run: () => void };
}

const useToasts = create<{ list: Toast[] }>(() => ({ list: [] }));
let next = 1;

/** Confirms something that happened. Pass `action` (usually Undo) when it can be reversed. */
export function toast(text: string, opts: { tone?: Toast["tone"]; action?: Toast["action"] } = {}) {
  useToasts.setState((s) => ({ list: [...s.list.slice(-3), { id: next++, text, tone: opts.tone ?? "success", action: opts.action }] }));
}
const dismiss = (id: number) => useToasts.setState((s) => ({ list: s.list.filter((t) => t.id !== id) }));

function ToastCard({ toast: t, depth, spread }: { toast: Toast; depth: number; spread: boolean }) {
  // Reading or aiming at the stack holds it open.
  useEffect(() => {
    if (spread) return;
    const timer = setTimeout(() => dismiss(t.id), t.action ? 8000 : 4500);
    return () => clearTimeout(timer);
  }, [spread, t]);
  return (
    <motion.li
      drag="x"
      dragSnapToOrigin
      dragElastic={0.6}
      onDragEnd={(_, i) => {
        if (Math.abs(i.offset.x) > 90) dismiss(t.id);
      }}
      initial={{ opacity: 0, y: 24, scale: 0.96 }}
      animate={{ opacity: spread || depth < 3 ? 1 : 0, y: spread ? -depth * 60 : -depth * 8, scale: spread ? 1 : 1 - depth * 0.04 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={spring.soft}
      style={{ zIndex: 10 - depth }}
      className="absolute inset-x-0 bottom-0 flex min-h-[52px] touch-pan-y items-center gap-3 rounded-card border border-line-strong bg-ink-800 py-2 pl-3.5 pr-2 text-[13px] text-slate-100 shadow-overlay"
    >
      {t.tone === "success" ? (
        <CheckDraw />
      ) : t.tone === "error" ? (
        <AlertTriangle size={15} aria-hidden className="shrink-0 text-error" />
      ) : (
        <Info size={15} aria-hidden className="shrink-0 text-accent" />
      )}
      <span className="flex-1 leading-snug">{t.text}</span>
      {t.action && (
        <button
          type="button"
          onClick={() => {
            t.action!.run();
            dismiss(t.id);
          }}
          className="h-8 rounded-control px-2.5 text-[12.5px] font-medium text-accent hover:bg-white/5"
        >
          {t.action.label}
        </button>
      )}
      <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss message" className="grid h-8 w-8 place-items-center rounded-control text-slate-500 hover:text-slate-200">
        <X size={14} />
      </button>
    </motion.li>
  );
}

/** Toast stack: newest in front, spreads on hover or focus, swipe sideways to dismiss. */
export function Toaster() {
  const list = useToasts((s) => s.list);
  const [spread, setSpread] = useState(false);
  useEffect(() => {
    if (!list.length) setSpread(false);
  }, [list.length]);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[65] flex justify-center px-4">
      <ul
        onPointerEnter={() => setSpread(true)}
        onPointerLeave={() => setSpread(false)}
        onFocus={() => setSpread(true)}
        onBlur={() => setSpread(false)}
        className={`relative w-full max-w-[380px] ${list.length ? "pointer-events-auto" : ""}`}
        style={{ height: list.length ? (spread ? list.length * 60 : 60) : 0 }}
      >
        <AnimatePresence>
          {[...list].reverse().map((t, depth) => (
            <ToastCard key={t.id} toast={t} depth={depth} spread={spread} />
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}
