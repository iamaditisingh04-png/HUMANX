"use client";

import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { spring } from "@/lib/motion";
import { CrossfadeIcon } from "./motion/CrossfadeIcon";
import { PulseRing, usePulseKey } from "./motion/Pulse";

interface Props {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
}

/**
 * Icon button with an accessible label and native tooltip.
 * Presses compress immediately (spring), icon changes crossfade with blur,
 * and switching a toggle on confirms with a single pulse ring.
 */
export function IconButton({ icon, label, onClick, active, disabled }: Props) {
  const pulse = usePulseKey(active);
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      whileTap={disabled ? undefined : { scale: 0.88 }}
      transition={spring.snap}
      className={`relative grid h-9 w-9 place-items-center rounded-control transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-30 ${
        active ? "bg-accent-soft text-cyan-50 shadow-[inset_0_0_0_1px_rgba(101,214,232,0.28)]" : "text-slate-400 hover:bg-white/[0.06] hover:text-slate-100"
      }`}
    >
      <CrossfadeIcon icon={icon} />
      <PulseRing trigger={pulse} className="rounded-control" />
    </motion.button>
  );
}
