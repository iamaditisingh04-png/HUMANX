import type { Metadata } from "next";
import { AnatomyTour } from "@/features/anatomy-tour/AnatomyTour";

export const metadata: Metadata = {
  title: "Journey — HUMANX",
  description: "A scroll-driven 3D journey through the regions of the human body.",
};

export default function TourPage() {
  return <AnatomyTour />;
}
