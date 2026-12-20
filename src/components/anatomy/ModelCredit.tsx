"use client";

import { useAnatomyStore } from "@/lib/store";

/** Credit the model's licence (CC BY-SA) requires wherever the body is shown. */
export function ModelCredit({ className = "" }: { className?: string }) {
  const attribution = useAnatomyStore((s) => s.model.active.attribution);
  if (!attribution) return null;
  return (
    <p className={`text-[11px] leading-relaxed text-slate-500 ${className}`}>
      Model: {attribution}.{" "}
      <a className="underline hover:text-slate-300" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">
        License
      </a>
    </p>
  );
}
