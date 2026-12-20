"use client";

import { MotionConfig, motion, useReducedMotion } from "framer-motion";
import { ConfirmHost } from "@/components/ui/confirm";
import { Toaster } from "@/components/ui/toast";
import { ease } from "@/lib/motion";

/**
 * Cinematic section transition. Templates remount on every navigation, so each page
 * enters behind a graphite curtain that lifts away along a thin cyan scan line, while
 * the page itself fades up beneath it.
 * MotionConfig honours the OS reduced-motion setting app-wide (transforms off, fades kept).
 */
export default function Template({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <MotionConfig reducedMotion="user">
      {/* Opacity only: a filter or transform here would re-anchor the fixed panels inside the page. */}
      <motion.div className="h-full" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5, ease: ease.out, delay: 0.15 }}>
        {children}
      </motion.div>
      {!reduced && <motion.div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-[60] bg-midnight-950"
        initial={{ clipPath: "inset(0% 0% 0% 0%)" }}
        animate={{ clipPath: "inset(0% 0% 100% 0%)" }}
        transition={{ duration: 0.75, ease: ease.inOut, delay: 0.05 }}
      >
        <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-cyan-300/70 to-transparent" />
      </motion.div>}
      <Toaster />
      <ConfirmHost />
    </MotionConfig>
  );
}
