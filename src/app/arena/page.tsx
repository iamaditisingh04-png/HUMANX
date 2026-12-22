import type { Metadata } from "next";
import { Arena } from "@/features/challenge-arena/Arena";

export const metadata: Metadata = {
  title: "Challenge Arena — HUMANX",
  description: "Identify structures on the 3D body, solve teaching cases and master one body system at a time.",
};

export default function ArenaPage() {
  return <Arena />;
}
