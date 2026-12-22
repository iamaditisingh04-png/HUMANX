"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Box, Microscope } from "lucide-react";
import { ORGANS } from "@/data/organs";
import { PROFILE_BY_ID } from "@/data/diseaseProfiles";
import type { ResearchTopic } from "@/lib/research/anatomy";
import { explorerHref } from "@/lib/navigation";

export { explorerHref };

export function useBackHere(): string {
  const path = usePathname();
  const params = useSearchParams().toString();
  return `${path}${params ? `?${params}` : ""}`;
}

/** The 3D structure and Pathology Lab condition behind a topic, when HUMANX has them. */
export function TopicLinks({ topic, why }: { topic: ResearchTopic; why?: string }) {
  const back = useBackHere();
  const organ = topic.organ ? ORGANS[topic.organ] : null;
  const disease = topic.disease ? PROFILE_BY_ID[topic.disease] : null;
  if (!organ && !disease) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-control border border-accent/20 bg-accent-soft/40 px-3 py-2">
      <span className="text-[12px] text-slate-300">{why ?? `${topic.label} in HUMANX:`}</span>
      {organ && (
        <Link href={explorerHref(organ.id, back)} className="inline-flex h-7 items-center gap-1.5 rounded-xs border border-accent/40 px-2 text-[12px] text-cyan-50 hover:bg-accent-soft">
          <Box size={12} aria-hidden /> Open {organ.name.replace(/ \((Left|Right)\)$/, "")} in 3D
        </Link>
      )}
      {disease && (
        <Link href={`/diseases?id=${disease.id}`} className="inline-flex h-7 items-center gap-1.5 rounded-xs border border-accent/40 px-2 text-[12px] text-cyan-50 hover:bg-accent-soft">
          <Microscope size={12} aria-hidden /> {disease.name} in the Pathology Lab
        </Link>
      )}
    </div>
  );
}
