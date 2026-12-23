"use client";

import Link from "next/link";
import { PersonStanding } from "lucide-react";
import { Pills } from "@/components/ui/Pills";
import { AVAILABLE_VARIANTS } from "@/lib/modelConfig";
import { chooseVariant, useAnatomyStore } from "@/lib/store";
import type { AnatomyVariant } from "@/types/anatomy";

export const BODY_NAME: Record<AnatomyVariant, string> = { female: "Female", male: "Male" };

/** Chooses the body every 3D world shows. The choice is remembered on this device. */
export function BodySwitch() {
  const variant = useAnatomyStore((s) => s.variant);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Pills label="Body shown" value={variant} onChange={chooseVariant} items={AVAILABLE_VARIANTS.map((v) => ({ key: v, label: BODY_NAME[v], title: `Adult ${v} body` }))} />
      <Link href="/compare" className="text-[12px] text-cyan-200 hover:underline">
        Compare both
      </Link>
    </div>
  );
}

/** The same choice as one small button, for the top bar. */
export function BodyChip() {
  const variant = useAnatomyStore((s) => s.variant);
  const other: AnatomyVariant = variant === "male" ? "female" : "male";
  return (
    <button
      type="button"
      onClick={() => chooseVariant(other)}
      aria-label={`${BODY_NAME[variant]} body shown. Switch to the ${other} body`}
      title={`Switch to the ${other} body`}
      className="flex h-8 items-center gap-1.5 rounded-control border border-line px-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-slate-300 transition-colors hover:border-accent/50 hover:text-slate-100 sm:px-2.5"
    >
      <PersonStanding size={13} strokeWidth={1.75} aria-hidden className="max-sm:hidden" />
      <span className="sm:hidden">{BODY_NAME[variant][0]}</span>
      <span className="hidden sm:inline">{BODY_NAME[variant]}</span>
    </button>
  );
}
