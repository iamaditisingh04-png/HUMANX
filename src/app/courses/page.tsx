import type { Metadata } from "next";
import { Discover } from "@/features/courses/ui/Discover";

export const metadata: Metadata = { title: "Courses · HUMANX" };

export default function CoursesPage() {
  return <Discover />;
}
