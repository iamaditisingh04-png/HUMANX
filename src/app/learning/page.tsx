import type { Metadata } from "next";
import { LearningHome } from "@/features/progress/ui/LearningHome";

export const metadata: Metadata = {
  title: "My learning — HUMANX",
  description: "Your learning paths, revision schedule, achievements and progress across every HUMANX world.",
};

export default function LearningPage() {
  return <LearningHome />;
}
