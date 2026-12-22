import type { Metadata } from "next";
import { CoursePage } from "@/features/courses/ui/CoursePage";

export const metadata: Metadata = { title: "Course · HUMANX" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CoursePage id={id} />;
}
