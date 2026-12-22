"use client";

import { motion } from "framer-motion";
import { X } from "lucide-react";
import { ease } from "@/lib/motion";
import { useImmersiveStore } from "../immersiveStore";

/** The one tool panel, above the dock: wide screens on the left, phones across the bottom. */
export function Panel({ title, children, sheet, wide = false }: { title: string; children: React.ReactNode; sheet: boolean; wide?: boolean }) {
  return (
    <motion.section
      aria-label={title}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.28, ease: ease.out }}
      className={`glass thin-scroll pointer-events-auto absolute overflow-y-auto rounded-card p-4 shadow-overlay ${
        sheet ? `inset-x-2 bottom-[84px] ${wide ? "max-h-[44vh]" : "max-h-[55vh]"}` : `bottom-[88px] left-4 ${wide ? "max-h-[44vh] w-[min(760px,calc(100%-2rem))]" : "max-h-[calc(100%-11rem)] w-[360px]"}`
      }`}
    >
      <header className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-display text-[16px] text-medical">{title}</h2>
        <button type="button" aria-label={`Close ${title}`} onClick={() => useImmersiveStore.getState().set({ tool: null })} className="grid h-8 w-8 place-items-center rounded-control text-slate-400 hover:bg-white/5 hover:text-slate-100">
          <X size={15} />
        </button>
      </header>
      {children}
    </motion.section>
  );
}
