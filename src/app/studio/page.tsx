import type { Metadata } from "next";
import { StudioHomePage } from "@/features/courses/ui/CourseBuilderPage";

export const metadata: Metadata = { title: "Faculty Studio · HUMANX" };

export default function StudioPage() {
  return <StudioHomePage />;
}
