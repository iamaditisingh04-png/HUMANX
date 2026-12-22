"use client";

import { motion, useReducedMotion } from "framer-motion";

export type MarkState = "idle" | "listening" | "thinking" | "speaking";
const SIGNAL = "M7 16h4l2.2-5 3.6 10 2.4-5H25";

/**
 * The mark of HUMANX Intelligence: the two strokes of an H joined by a nerve signal instead of a
 * bar. The signal only moves while something is really happening.
 */
export function IntelligenceMark({ state = "idle", size = 28, className = "" }: { state?: MarkState; size?: number; className?: string }) {
  const still = useReducedMotion() || state === "idle";
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden className={`shrink-0 ${className}`}>
      <path d="M7 5v22M25 5v22" stroke="var(--color-medical)" strokeWidth="2.2" strokeLinecap="round" />
      <path d={SIGNAL} stroke="var(--color-violet)" strokeOpacity={still ? 1 : 0.3} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      {!still && (
        <motion.path
          key={state}
          d={SIGNAL}
          stroke={state === "listening" ? "var(--color-accent)" : "var(--color-violet-bright)"}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0.22, pathOffset: 0 }}
          animate={{ pathOffset: [0, 0.8] }}
          transition={{ duration: state === "speaking" ? 0.9 : 1.3, repeat: Infinity, ease: "easeInOut", repeatType: state === "listening" ? "reverse" : "loop" }}
        />
      )}
    </svg>
  );
}
