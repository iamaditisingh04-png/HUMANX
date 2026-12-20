"use client";

import { useEffect, useId, useRef } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { prefersReducedMotion, spring } from "@/lib/motion";
import { CrossfadeIcon } from "./motion/CrossfadeIcon";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "ai";

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-accent text-[#06141a] font-medium enabled:hover:brightness-110",
  secondary: "border border-line-strong bg-white/[0.02] text-slate-200 enabled:hover:border-accent/50 enabled:hover:text-slate-50",
  ghost: "text-slate-400 enabled:hover:bg-white/[0.05] enabled:hover:text-slate-100",
  danger: "border border-error/40 text-red-200 enabled:hover:bg-error/10",
  ai: "border border-violet/45 bg-violet-soft text-slate-50 enabled:hover:border-violet",
};
const SIZE = { sm: "h-8 px-2.5 text-[12px]", md: "h-10 px-4 text-[13px]", lg: "h-11 px-5 text-[13.5px]" };

interface Props {
  children: React.ReactNode;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  variant?: ButtonVariant;
  size?: keyof typeof SIZE;
  icon?: LucideIcon;
  iconEnd?: LucideIcon;
  type?: "button" | "submit";
  disabled?: boolean;
  /** Why the action is unavailable. Shown next to the button, not only in a tooltip. */
  disabledReason?: string;
  /** Real progress, 0–1: the button fills as the work it describes gets done. */
  progress?: number;
  /** Waiting on something with no measurable fraction. */
  busy?: boolean;
  /** Leans towards a mouse pointer. Off for touch and reduced motion. */
  magnetic?: boolean;
  full?: boolean;
  className?: string;
  "aria-label"?: string;
  "data-tour-start"?: boolean;
}

/** Pointer attraction of at most a few pixels; never active for touch or reduced motion. */
function useMagnet(enabled: boolean) {
  const ref = useRef<HTMLButtonElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 260, damping: 20, mass: 0.5 });
  const sy = useSpring(y, { stiffness: 260, damping: 20, mass: 0.5 });
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el || prefersReducedMotion() || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      x.set(((e.clientX - r.left) / r.width - 0.5) * 10);
      y.set(((e.clientY - r.top) / r.height - 0.5) * 8);
    };
    const leave = () => {
      x.set(0);
      y.set(0);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, [enabled, x, y]);
  return { ref, x: sx, y: sy };
}

export function Button({
  children,
  onClick,
  variant = "secondary",
  size = "md",
  icon,
  iconEnd,
  type = "button",
  disabled,
  disabledReason,
  progress,
  busy,
  magnetic = false,
  full,
  className = "",
  ...aria
}: Props) {
  const magnet = useMagnet(magnetic);
  const reasonId = useId();
  const off = disabled || !!disabledReason || busy;
  const button = (
    <motion.button
      ref={magnet.ref}
      type={type}
      onClick={onClick}
      disabled={off}
      aria-busy={busy || undefined}
      aria-describedby={disabledReason ? reasonId : undefined}
      whileTap={off ? undefined : { scale: 0.96 }}
      transition={spring.snap}
      style={magnetic ? { x: magnet.x, y: magnet.y } : undefined}
      className={`relative inline-flex shrink-0 select-none items-center justify-center gap-2 overflow-hidden rounded-control transition-[color,background-color,border-color,filter] duration-200 disabled:cursor-not-allowed disabled:opacity-45 ${VARIANT[variant]} ${SIZE[size]} ${full ? "w-full" : ""} ${className}`}
      {...aria}
    >
      {progress !== undefined && (
        <span
          aria-hidden
          className="absolute inset-y-0 left-0 bg-accent-strong/30 transition-[width] duration-500"
          style={{ width: `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%` }}
        />
      )}
      {busy && <span aria-hidden className="hx-indeterminate absolute bottom-0 left-0 h-[2px] bg-current" />}
      {icon && <CrossfadeIcon icon={icon} size={size === "sm" ? 13 : 15} className="relative" />}
      <span className="relative">{children}</span>
      {iconEnd && <CrossfadeIcon icon={iconEnd} size={size === "sm" ? 13 : 15} className="relative" />}
    </motion.button>
  );
  if (!disabledReason) return button;
  return (
    <span className={`flex flex-col gap-1.5 ${full ? "w-full" : "items-start"}`}>
      {button}
      <span id={reasonId} className="text-[12px] leading-snug text-slate-500">
        {disabledReason}
      </span>
    </span>
  );
}
