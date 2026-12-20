"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { ease, spring } from "@/lib/motion";

/** A heading that opens its own content in place. */
export function Expandable({ title, children, defaultOpen = true, hint }: { title: string; children: React.ReactNode; defaultOpen?: boolean; hint?: string }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-t border-line">
      <h3>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-h-11 w-full items-center justify-between gap-3 text-left">
          <span className={`text-[13.5px] font-medium transition-colors ${open ? "text-slate-50" : "text-slate-300"}`}>{title}</span>
          <span className="flex items-center gap-2">
            {hint && <span className="text-[11px] text-slate-500">{hint}</span>}
            <motion.span initial={false} animate={{ rotate: open ? 180 : 0 }} transition={spring.snap} className="text-slate-500">
              <ChevronDown size={14} aria-hidden />
            </motion.span>
          </span>
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: ease.out }}
            className="overflow-hidden"
          >
            <div className="pb-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
