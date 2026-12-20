"use client";

import { AnimatePresence, motion } from "framer-motion";
import { getOrgan } from "@/data/organs";
import { SYSTEM_BY_ID } from "@/data/systems";
import { useAnatomyStore } from "@/lib/store";
import { useGuideStore } from "@/features/tour-guide/guideStore";
import { MaskReveal } from "@/components/ui/motion/MaskReveal";
import { ease } from "@/lib/motion";

/**
 * Specimen title: when a structure is selected its name rises into the viewport in oversized
 * display type, with a scan line drawing beneath it — the cinematic "entering the organ" beat
 * that accompanies the 3D scan sweep. Decorative (aria-hidden); the inspector carries the
 * accessible details. Hidden during the guided tour, whose card already names the structure.
 */
export function FocusTitle() {
  const selectedId = useAnatomyStore((s) => s.selectedId);
  const loadedIds = useAnatomyStore((s) => s.loadedIds);
  const touring = useGuideStore((s) => s.active);
  const organ = getOrgan(selectedId);
  const system = organ ? SYSTEM_BY_ID[organ.system] : null;
  const index = organ ? loadedIds.indexOf(organ.id) : -1;

  return (
    <div aria-hidden className="pointer-events-none absolute left-4 top-[88px] max-w-[min(360px,38%)]">
      <AnimatePresence mode="wait">
        {organ && system && !touring && (
          <motion.div
            key={organ.id}
            exit={{ opacity: 0, y: -14, filter: "blur(6px)" }}
            transition={{ duration: 0.28, ease: ease.in }}
          >
            <motion.p
              className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-slate-400"
              initial={{ clipPath: "inset(0 100% 0 0)" }}
              animate={{ clipPath: "inset(0 0% 0 0)" }}
              transition={{ duration: 0.6, ease: ease.out }}
            >
              <span className="tabular-nums text-cyan-200/80">{index >= 0 ? String(index + 1).padStart(2, "0") : "—"}</span>
              <span className="text-slate-600">/ {loadedIds.length}</span>
              <span className="h-[6px] w-[6px] rounded-[1px]" style={{ background: system.color }} />
              {system.name}
            </motion.p>
            <MaskReveal
              text={organ.name}
              delay={0.08}
              step={0.07}
              className="mt-2 block font-display text-[clamp(34px,4.2vw,64px)] font-light leading-[0.95] tracking-[-0.025em] text-medical [text-shadow:0_2px_24px_rgba(5,8,14,0.8)]"
            />
            <motion.div
              className="mt-4 h-px w-40 origin-left bg-gradient-to-r from-cyan-300/80 via-accent/40 to-transparent"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.9, ease: ease.out, delay: 0.25 }}
            />
            <motion.p
              className="mt-2 font-mono text-[10.5px] uppercase tracking-[0.18em] text-slate-500"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.5 }}
            >
              {organ.kind} · {organ.region}
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Stage the focus: the viewport edges darken while a structure is selected. */
export function FocusVignette() {
  const focused = useAnatomyStore((s) => !!s.selectedId);
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_55%_50%,transparent_35%,rgba(4,6,12,0.6)_100%)]"
      initial={false}
      animate={{ opacity: focused ? 1 : 0 }}
      transition={{ duration: 0.8, ease: ease.out }}
    />
  );
}
