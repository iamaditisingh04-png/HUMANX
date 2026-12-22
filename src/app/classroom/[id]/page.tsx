import type { Metadata } from "next";
import { ClassroomGate } from "@/features/classroom/ui/ClassroomGate";

export const metadata: Metadata = { title: "Classroom session · HUMANX" };

export default async function ClassroomSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ClassroomGate id={id} />;
}
