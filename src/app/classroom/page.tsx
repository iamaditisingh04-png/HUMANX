import type { Metadata } from "next";
import { Lobby } from "@/features/classroom/ui/Lobby";

export const metadata: Metadata = { title: "Classroom · HUMANX" };

export default function ClassroomPage() {
  return <Lobby />;
}
