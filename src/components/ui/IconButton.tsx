"use client";

import type { LucideIcon } from "lucide-react";

interface Props {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
}

/** Compact icon button with an accessible label and a native tooltip. */
export function IconButton({ icon: Icon, label, onClick, active, disabled }: Props) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      className={`grid h-8 w-8 place-items-center rounded-[4px] transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
        active ? "bg-accent-soft text-slate-100" : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-100"
      }`}
    >
      <Icon size={15} strokeWidth={1.6} />
    </button>
  );
}
