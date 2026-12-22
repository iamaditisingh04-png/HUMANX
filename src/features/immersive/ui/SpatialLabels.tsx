"use client";

import { useMemo } from "react";
import { ORGANS } from "@/data/organs";
import { baseName, baseOf } from "@/data/topics";
import { isMeshVisible, useAnatomyStore } from "@/lib/store";
import { useImmersiveStore } from "../immersiveStore";
import { spatialLabels } from "../scene/labels";
import { memberOf } from "../spatial";

/** Landmarks named on the whole body: one per region, enough to orient by. */
const LANDMARKS = ["brain", "heart", "lung", "liver", "stomach", "kidney", "small_intestine", "pelvis", "femur", "humerus"];

/** Which structures are named: landmarks on the whole body, a system's parts, or the selection and its neighbours. */
function useLabelIds(small: boolean): string[] {
  const loaded = useAnatomyStore((s) => s.loadedIds);
  const selected = useAnatomyStore((s) => s.selectedId);
  const vis = useAnatomyStore((s) => `${[...s.hiddenIds].join()}|${[...s.hiddenSystems].join()}|${s.isolatedId}|${s.layerMode}`);
  const { system, tool, arriving, quiet } = useImmersiveStore();
  return useMemo(() => {
    if (arriving || quiet || tool === "compare" || tool === "check" || !loaded.length) return [];
    const s = useAnatomyStore.getState();
    const shown = (id: string) => id !== "skin" && isMeshVisible(id, ORGANS[id]?.system, s);
    let ids: string[];
    if (selected) ids = [selected, ...(ORGANS[selected]?.related ?? [])];
    else if (system) ids = [...new Set(loaded.filter((id) => ORGANS[id]?.system === system).map((id) => memberOf(baseOf(id), loaded)!))];
    else ids = LANDMARKS.flatMap((b) => memberOf(b, loaded) ?? []);
    // One name per structure: a pair is named once, unless both sides are what was selected.
    const seen = new Set<string>();
    return ids.filter((id) => loaded.includes(id) && shown(id) && (id === selected || (!seen.has(baseOf(id)) && !!seen.add(baseOf(id))))).slice(0, small ? 5 : 9);
  }, [loaded, selected, system, tool, arriving, quiet, small, vis]);
}

/**
 * Names beside the structures, placed every frame by the scene so they never overlap and fade
 * with distance. Each is a button: choosing it selects the structure.
 */
export function SpatialLabels({ small }: { small: boolean }) {
  const ids = useLabelIds(small);
  const selected = useAnatomyStore((s) => s.selectedId);
  return (
    <div aria-label="Structure names" role="list" className="pointer-events-none absolute inset-0 isolate overflow-hidden">
      {ids.map((id) => (
        <div
          key={id}
          role="listitem"
          ref={(el) => {
            if (!el) return;
            spatialLabels.set(id, el);
            return () => void spatialLabels.delete(id);
          }}
          className="absolute left-0 top-0 transition-opacity duration-300"
          style={{ opacity: 0, visibility: "hidden" }}
        >
          <div className="absolute left-0 top-0 whitespace-nowrap px-1.5">
            <button
              type="button"
              onClick={() => useAnatomyStore.getState().select(id)}
              className={`pointer-events-auto rounded-xs px-1.5 py-0.5 text-left text-[12.5px] leading-tight backdrop-blur-[2px] transition-colors ${
                id === selected ? "bg-accent-soft text-cyan-50" : "bg-ink-950/55 text-slate-200 hover:text-slate-50"
              }`}
            >
              {baseName(id)}
            </button>
          </div>
          <svg aria-hidden className="absolute left-0 top-0 overflow-visible" width="1" height="1">
            <line x1="0" y1="0" x2="0" y2="0" stroke="rgba(101,214,232,0.45)" strokeWidth="1" />
          </svg>
        </div>
      ))}
    </div>
  );
}
