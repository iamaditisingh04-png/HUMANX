"use client";

import AnatomyCanvas from "@/components/anatomy/AnatomyCanvas";
import { LivingLayers } from "./LivingLayers";

/** The shared anatomy viewport (same model, lighting and controls) with the simulation layers. */
export default function LivingCanvas() {
  return (
    <AnatomyCanvas>
      <LivingLayers />
    </AnatomyCanvas>
  );
}
