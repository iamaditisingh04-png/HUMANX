"use client";

import { ORGANS } from "@/data/organs";
import { useAnatomyStore } from "@/lib/store";
import type { LayerMode, SystemId } from "@/types/anatomy";
import { useImmersiveStore } from "./immersiveStore";

/** The layer that shows a system best: skin for the skin, bones alone for the skeleton, skin off otherwise. */
export const layerFor = (system: SystemId | null): LayerMode => (system === "integumentary" ? "skin" : system === "skeletal" ? "skeletal" : system ? "dissected" : "translucent");

/** Movement between the whole body, one system and one structure. Each level frames what it shows. */
export const scope = {
  body() {
    const s = useAnatomyStore.getState();
    useImmersiveStore.getState().set({ system: null, alone: false });
    s.select(null);
    s.isolate(null);
    s.setHighlight([]);
    s.setLayerMode("translucent");
    s.sendCamera({ type: "reset" });
  },
  system(id: SystemId) {
    const s = useAnatomyStore.getState();
    const ids = s.loadedIds.filter((x) => ORGANS[x]?.system === id);
    if (!ids.length) return;
    useImmersiveStore.getState().set({ system: id, alone: false });
    s.select(null);
    s.isolate(null);
    s.setLayerMode(layerFor(id));
    s.setHighlight(id === "integumentary" ? [] : ids);
    s.sendCamera({ type: "frame", organIds: ids, direction: [0.3, 0.06, 1] });
  },
  structure(id: string) {
    const s = useAnatomyStore.getState();
    if (!s.loadedIds.includes(id)) return;
    s.select(id);
  },
  /** Everything back as it was on arrival: visibility, layer, camera and tools. Discoveries are kept. */
  reset() {
    useImmersiveStore.getState().set({ tool: null });
    useAnatomyStore.getState().resetVisibility();
    scope.body();
  },
};

/** Applies a selection: it is found, its system becomes the scope, and the camera goes to it. */
export function showStructure(id: string) {
  const s = useAnatomyStore.getState();
  const system = ORGANS[id]?.system ?? null;
  const im = useImmersiveStore.getState();
  im.find(id);
  im.set({ system });
  if (s.layerMode === "skeletal" && system !== "skeletal") s.setLayerMode("dissected");
  if (s.layerMode === "skin" && system !== "integumentary") s.setLayerMode("dissected");
  if (im.alone) s.isolate(id);
  s.setHighlight(id === "skin" ? [] : [id]);
  // On narrow screens the details sheet covers the lower part of the view, so the structure is raised above it.
  if (window.matchMedia("(max-width: 1023px)").matches) s.sendCamera({ type: "frame", organIds: [id], lift: 0.22 });
  else s.sendCamera({ type: "focus", organId: id });
}
