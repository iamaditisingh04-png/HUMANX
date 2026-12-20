"use client";

import { useId, useRef } from "react";
import { motion } from "framer-motion";
import { spring } from "@/lib/motion";

export interface PillItem<T extends string> {
  key: T;
  label: React.ReactNode;
  title?: string;
  disabled?: boolean;
}

/**
 * One-of-many choice. The selected pill glides to the new option.
 * `tabs` switches panels; `choice` sets an option. Arrow keys move in both.
 */
export function Pills<T extends string>({
  items,
  value,
  onChange,
  label,
  kind = "choice",
  panelId,
  wrap,
  className = "",
}: {
  items: readonly PillItem<T>[];
  value: T;
  onChange: (key: T) => void;
  label: string;
  kind?: "tabs" | "choice";
  panelId?: string;
  wrap?: boolean;
  className?: string;
}) {
  const id = useId();
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const tabs = kind === "tabs";
  const move = (dir: number) => {
    const on = items.filter((i) => !i.disabled);
    const next = on[(on.findIndex((i) => i.key === value) + dir + on.length) % on.length];
    onChange(next.key);
    refs.current[next.key]?.focus();
  };
  return (
    <div
      role={tabs ? "tablist" : "radiogroup"}
      aria-label={label}
      onKeyDown={(e) => {
        const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!dir) return;
        e.preventDefault();
        e.stopPropagation();
        move(dir);
      }}
      className={`flex gap-0.5 rounded-control border border-line bg-ink-950/60 p-1 ${wrap ? "flex-wrap" : "no-scrollbar overflow-x-auto"} ${className}`}
    >
      {items.map((it) => {
        const active = it.key === value;
        return (
          <button
            key={it.key}
            ref={(el) => {
              refs.current[it.key] = el;
            }}
            type="button"
            role={tabs ? "tab" : "radio"}
            aria-selected={tabs ? active : undefined}
            aria-checked={tabs ? undefined : active}
            aria-controls={tabs ? panelId : undefined}
            tabIndex={active ? 0 : -1}
            title={it.title}
            disabled={it.disabled}
            onClick={() => onChange(it.key)}
            className={`relative h-8 whitespace-nowrap rounded-[6px] px-3 text-[12.5px] transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${wrap ? "" : "flex-1"} ${
              active ? "font-medium text-slate-50" : "text-slate-400 enabled:hover:text-slate-100"
            }`}
          >
            {active && (
              <motion.span
                layoutId={`hx-pill-${id}`}
                transition={spring.soft}
                className="absolute inset-0 rounded-[6px] bg-accent-soft shadow-[inset_0_0_0_1px_rgba(56,191,199,0.45)]"
              />
            )}
            <span className="relative inline-flex items-center gap-1.5">{it.label}</span>
          </button>
        );
      })}
    </div>
  );
}
