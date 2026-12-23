"use client";

import { useEffect, useState } from "react";
import { ORGANS } from "@/data/organs";
import { useGestureStore } from "@/features/gesture-control/gestureStore";
import { useGuideStore } from "@/features/tour-guide/guideStore";
import { TOURS, type TourId } from "@/features/tour-guide/tourSteps";
import { tourLevel } from "@/features/ai-tutor/runAction";
import { openBodyWith, useAnatomyStore } from "@/lib/store";
import { useImmersiveStore } from "./immersiveStore";
import { HUB, readOrigin, type Origin } from "./routes";
import { endAr } from "./ar/ar";

/**
 * Entering puts the shared body into a clean view; leaving puts back exactly what the student
 * had in the world they came from (layer, hidden structures, selection, labels).
 * Also reads ?from=, ?focus=, ?tour= and ?step= once.
 */
export function useImmersiveSession(): Origin {
  const [origin, setOrigin] = useState<Origin>(HUB);
  const loaded = useAnatomyStore((s) => s.loadedIds.length > 0);
  const [focus, setFocus] = useState<string | null>(null);

  useEffect(() => {
    const before = useAnatomyStore.getState();
    const saved = {
      hiddenIds: before.hiddenIds,
      hiddenSystems: before.hiddenSystems,
      isolatedId: before.isolatedId,
      layerMode: before.layerMode,
      showLabels: before.showLabels,
      highlightIds: before.highlightIds,
      selectedId: before.selectedId,
      autoRotate: before.autoRotate,
    };
    useAnatomyStore.setState({ hiddenIds: new Set(), hiddenSystems: new Set(), isolatedId: null, layerMode: "translucent", showLabels: true, highlightIds: [], selectedId: null, autoRotate: false });
    useImmersiveStore.getState().enter();

    const q = new URLSearchParams(window.location.search);
    setOrigin(readOrigin(q.get("from")));
    const f = q.get("focus");
    if (f && Object.hasOwn(ORGANS, f)) {
      openBodyWith([f]);
      setFocus(f);
    }
    const tour = q.get("tour");
    if (tour && Object.hasOwn(TOURS, tour)) {
      const step = Math.max(0, Math.min(TOURS[tour as TourId].steps.length - 1, Number(q.get("step")) || 0));
      useGuideStore.getState().request({ tourId: tour as TourId, level: tourLevel(), step });
    }
    // Arriving with a structure or a tour to resume goes straight there.
    if (f || tour) useImmersiveStore.getState().set({ arriving: false });
    return () => {
      endAr();
      useGuideStore.getState().request(null);
      useGestureStore.getState().setPanelOpen(false);
      useAnatomyStore.setState(saved);
    };
  }, []);

  // A structure asked for in the link is selected once the arrival has finished.
  const arriving = useImmersiveStore((s) => s.arriving);
  useEffect(() => {
    if (!focus || !loaded || arriving) return;
    setFocus(null);
    useAnatomyStore.getState().select(focus);
  }, [focus, loaded, arriving]);

  return origin;
}
