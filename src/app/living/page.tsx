import type { Metadata } from "next";
import { LivingHuman } from "@/features/living-human/LivingHuman";

export const metadata: Metadata = { title: "Living Human — HUMANX" };

export default function LivingPage() {
  return <LivingHuman />;
}
