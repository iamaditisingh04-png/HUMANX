import type { Metadata } from "next";
import { BodyExplorer } from "@/features/body-explorer/BodyExplorer";

export const metadata: Metadata = { title: "Body Explorer — HUMANX" };

export default function ExplorerPage() {
  return <BodyExplorer />;
}
