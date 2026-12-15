import { Suspense } from "react";
import type { Metadata } from "next";
import { DiseaseExplorer } from "@/features/disease-explorer/DiseaseExplorer";

export const metadata: Metadata = {
  title: "Disease Explorer — HUMANX",
  description: "Explore how common diseases affect human anatomy, with information from MedlinePlus and NIH.",
};

export default function DiseasesPage() {
  // useSearchParams (selected disease) needs a Suspense boundary for static rendering.
  return (
    <Suspense fallback={<div className="h-screen bg-ink-950" />}>
      <DiseaseExplorer />
    </Suspense>
  );
}
