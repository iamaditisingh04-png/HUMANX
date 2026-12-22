"use client";

import { motion } from "framer-motion";
import { Button } from "@/components/ui/Button";
import { ease } from "@/lib/motion";
import { AR_REASON, useArStore } from "../ar/ar";

const TOUCH = [
  ["Turn the body", "Drag with one finger"],
  ["Move closer", "Pinch apart; pinch together to step back"],
  ["Slide the view", "Drag with two fingers"],
  ["Choose a structure", "Tap it, or tap its name"],
];
const POINTER = [
  ["Turn the body", "Drag, or use the arrow keys"],
  ["Move closer", "Scroll, or + and −"],
  ["Slide the view", "Right-drag"],
  ["Choose a structure", "Click it, or click its name · Esc steps back"],
  ["Focus and hide", "F shows only the selection · H hides the interface"],
];

/** A short card on how to move, written for the input in use. Opens once per visit, and again with "?". */
export function Guide({ touch, onClose }: { touch: boolean; onClose: () => void }) {
  const support = useArStore((s) => s.support);
  const rows = touch ? TOUCH : POINTER;
  return (
    <motion.div
      role="dialog"
      aria-modal="false"
      aria-labelledby="immersive-guide"
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 6 }}
      transition={{ duration: 0.35, ease: ease.out }}
      className="glass pointer-events-auto absolute left-1/2 top-1/2 w-[min(400px,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-card p-5 shadow-overlay"
    >
      <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-accent">Immersive Mode</p>
      <h2 id="immersive-guide" className="mt-1 font-display text-[20px] text-medical">
        Moving through the body
      </h2>
      <dl className="mt-3 flex flex-col gap-2 text-[13px]">
        {rows.map(([what, how]) => (
          <div key={what} className="flex justify-between gap-4">
            <dt className="text-slate-100">{what}</dt>
            <dd className="text-right text-slate-400">{how}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-[12.5px] leading-snug text-slate-400">
        Hand gestures are optional: the hand button turns them on, and the camera only starts after you allow it. {support === "supported" ? "AR is available on this device (experimental)." : support !== "checking" ? AR_REASON[support] : ""}
      </p>
      <div className="mt-4 flex justify-end">
        <Button variant="primary" onClick={onClose}>
          Start exploring
        </Button>
      </div>
    </motion.div>
  );
}
