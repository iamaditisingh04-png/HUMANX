import { Suspense } from "react";
import type { Metadata } from "next";
import { DiseaseExplorer } from "@/features/disease-explorer/DiseaseExplorer";

export const metadata: Metadata = {
  title: "Pathology Lab — HUMANX",
  description: "See how sixteen conditions develop and change human anatomy, with sources from MedlinePlus, NIH and NCBI.",
};

export default function DiseasesPage() {
  // useSearchParams (selected disease) needs a Suspense boundary for static rendering.
  return (
    <Suspense fallback={<div className="h-screen bg-ink-950" />}>
      <DiseaseExplorer />
    </Suspense>
  );
}
