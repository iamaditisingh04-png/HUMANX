"use client";

import { useAnatomyStore } from "@/lib/store";

/** Credit the model's licence requires wherever the body is shown. */
export function ModelCredit({ className = "" }: { className?: string }) {
  const { attribution, licenseUrl, creditsUrl } = useAnatomyStore((s) => s.model.active);
  if (!attribution) return null;
  return (
    <p className={`text-[11px] leading-relaxed text-slate-500 ${className}`}>
      Model: {attribution}.{" "}
      <a className="underline hover:text-slate-300" href={licenseUrl} target="_blank" rel="noreferrer">
        License
      </a>{" "}
      <a className="underline hover:text-slate-300" href={creditsUrl} target="_blank" rel="noreferrer">
        Credits
      </a>
    </p>
  );
}
