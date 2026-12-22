import type { Metadata } from "next";
import { ImmersiveMode } from "@/features/immersive/ImmersiveMode";

export const metadata: Metadata = {
  title: "Immersive Mode — HUMANX",
  description: "Travel through the 3D body with your mouse, touch, keyboard or hands, take guided journeys and compare structures side by side.",
};

export default function ImmersivePage() {
  return <ImmersiveMode />;
}
