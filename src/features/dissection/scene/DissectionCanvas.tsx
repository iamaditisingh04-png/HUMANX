"use client";

import AnatomyCanvas from "@/components/anatomy/AnatomyCanvas";
import { LabLayers } from "./LabLayers";

/** The shared anatomy viewport (same model, lighting and controls) with the dissection layers. */
export default function DissectionCanvas() {
  return (
    <AnatomyCanvas>
      <LabLayers />
    </AnatomyCanvas>
  );
}
