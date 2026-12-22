"use client";

import AnatomyCanvas from "@/components/anatomy/AnatomyCanvas";
import { GestureBridge } from "@/features/gesture-control/GestureBridge";
import { ArBridge } from "../ar/ArBridge";
import { useArStore } from "../ar/ar";
import { Arrival } from "./Arrival";
import { Atmosphere } from "./Atmosphere";
import { CompareStage } from "./CompareStage";
import { SpatialLabelTracker } from "./SpatialLabelTracker";

/** The shared anatomy viewport, with everything Immersive Mode adds to it. */
export default function ImmersiveScene() {
  const xr = useArStore((s) => s.session !== null);
  return (
    <AnatomyCanvas immersive xr={xr}>
      {!xr && (
        <>
          <Atmosphere />
          <Arrival />
          <CompareStage />
          <SpatialLabelTracker />
          <GestureBridge />
        </>
      )}
      <ArBridge />
    </AnatomyCanvas>
  );
}
