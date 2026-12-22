import type { Metadata } from "next";
import { CourseBuilderPage } from "@/features/courses/ui/CourseBuilderPage";

export const metadata: Metadata = { title: "Course builder · HUMANX" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CourseBuilderPage id={id} />;
}
