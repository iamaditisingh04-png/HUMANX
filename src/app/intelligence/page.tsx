import type { Metadata } from "next";
import { Intelligence } from "@/features/intelligence/Intelligence";

export const metadata: Metadata = {
  title: "HUMANX Intelligence",
  description: "Ask about anatomy, physiology and disease, take quizzes, and keep notes and progress.",
};

export default function IntelligencePage() {
  return <Intelligence />;
}
