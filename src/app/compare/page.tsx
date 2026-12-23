import type { Metadata } from "next";
import { CompareBodies } from "@/features/compare/CompareBodies";

export const metadata: Metadata = { title: "Compare bodies — HUMANX" };

export default function ComparePage() {
  return <CompareBodies />;
}
