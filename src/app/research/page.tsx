import type { Metadata } from "next";
import { Suspense } from "react";
import { ResearchLab } from "@/features/research/ui/ResearchLab";

export const metadata: Metadata = { title: "Research Lab · HUMANX" };

export default function ResearchPage() {
  return (
    <Suspense>
      <ResearchLab />
    </Suspense>
  );
}
