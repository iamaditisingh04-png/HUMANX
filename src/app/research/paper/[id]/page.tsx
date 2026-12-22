import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isPaperId } from "@/lib/research/ids";
import { PaperReader } from "@/features/research/ui/PaperReader";

export const metadata: Metadata = { title: "Paper · Research Lab · HUMANX" };

export default async function PaperPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isPaperId(id)) notFound();
  return (
    <Suspense>
      <PaperReader id={id} />
    </Suspense>
  );
}
