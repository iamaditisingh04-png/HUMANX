"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";

/**
 * Crossfades between icons with a short blur, so a state change (eye → eye-off,
 * maximise → minimise) reads as one control changing rather than a swap.
 * Both icons share one grid cell, so the button never changes size mid-transition.
 */
export function CrossfadeIcon({ icon: Icon, size = 15, strokeWidth = 1.6, className = "" }: { icon: LucideIcon; size?: number; strokeWidth?: number; className?: string }) {
  const key = Icon.displayName ?? Icon.name;
  return (
    <span className={`grid place-items-center [&>*]:col-start-1 [&>*]:row-start-1 ${className}`} aria-hidden>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={key}
          className="grid place-items-center"
          initial={{ opacity: 0, scale: 0.6, filter: "blur(4px)" }}
          animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
          exit={{ opacity: 0, scale: 0.6, filter: "blur(4px)" }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        >
          <Icon size={size} strokeWidth={strokeWidth} />
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
