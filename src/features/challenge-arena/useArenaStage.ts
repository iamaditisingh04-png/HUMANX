"use client";

import { useEffect, useState } from "react";
import { getOrgan } from "@/data/organs";
import { membersOfBase } from "@/data/topics";
import { variantFor } from "@/lib/modelConfig";
import { currentBody, openBody, useAnatomyStore } from "@/lib/store";
import { cleared, regionFrame } from "./bank/fromContent";
import { bodiesFor } from "./engine";
import { STAGE_DIRECTION } from "./stage";
import type { ArenaQuestion } from "./types";

/** What the 3D body shows: a preview in the hub, or a question before or after its answer. */
export type StageView = { highlight: string[] } | { q: ArenaQuestion; answered: boolean };

/**
 * Keeps the body in step with the arena, and puts the student's own view back on leaving.
 * Before an answer nothing on the model is named or marked, except what the question highlights.
 */
export function useArenaStage(view: StageView, mounted: boolean) {
  useEffect(() => {
    const { hiddenIds, hiddenSystems, isolatedId, layerMode, showLabels, highlightIds, selectedId, autoRotate } = useAnatomyStore.getState();
    useAnatomyStore.setState({ autoRotate: false });
    return () => useAnatomyStore.setState({ hiddenIds, hiddenSystems, isolatedId, layerMode, showLabels, highlightIds, selectedId, autoRotate });
  }, []);

  const loaded = useAnatomyStore((s) => s.loadedIds);
  const q = "q" in view ? view.q : null;
  // A question is asked on a body that has what it is about.
  useEffect(() => {
    if (!mounted || !q) return;
    const variant = currentBody();
    const can = q.type === "find" || q.type === "identify" ? bodiesFor(q) : q.structure ? [variantFor(membersOfBase(q.structure), variant)] : [variant];
    if (can.length && !can.includes(variant)) openBody(can[0]);
  }, [q, mounted]);
  const answered = "q" in view && view.answered;
  const preview = "q" in view ? "" : view.highlight.join(",");
  useEffect(() => {
    if (!mounted || !loaded.length) return;
    const on3D = q && (q.type === "find" || q.type === "identify") ? q : null;
    const base = q && !on3D && answered && q.structure ? q.structure : null;
    const show = on3D ? (answered || on3D.type === "identify" ? on3D.target : []) : base ? membersOfBase(base).filter((id) => loaded.includes(id)) : preview ? preview.split(",") : [];
    const hide = on3D ? on3D.hide : base ? cleared(base) : [];
    const frame = on3D ? on3D.frame : base ? regionFrame(base) : [];
    const s = useAnatomyStore.getState();
    useAnatomyStore.setState({ hiddenIds: new Set(hide), hiddenSystems: new Set(), isolatedId: null, layerMode: base === "skin" || show.includes("skin") ? "skin" : "dissected", showLabels: false, selectedId: null, hoveredId: null });
    s.setHighlight(show.filter((id) => loaded.includes(id)));
    // The camera stays put when a 3D question is answered, so the student sees the same view explained.
    if (on3D && answered) return;
    if (frame.length) s.sendCamera({ type: "frame", organIds: frame, direction: STAGE_DIRECTION });
    else s.sendCamera({ type: "reset" });
  }, [q, answered, preview, loaded, mounted]);
}

/** The body can be used for questions: loaded, and not the placeholder shapes. */
export function useBody(): "loading" | "ready" | "failed" {
  const model = useAnatomyStore((s) => s.model);
  const count = useAnatomyStore((s) => s.loadedIds.length);
  if (model.status === "error" || model.active.isPlaceholder) return "failed";
  return model.status === "ready" && count ? "ready" : "loading";
}

/** Structures that can be stepped through with the keyboard: everything still shown, in body order. */
export function candidates(hide: string[]): string[] {
  return useAnatomyStore.getState().loadedIds.filter((id) => id !== "skin" && !hide.includes(id) && getOrgan(id));
}

/** Null until the width is known. */
export function useWide(): boolean | null {
  const [wide, setWide] = useState<boolean | null>(null);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 1024px)");
    const read = () => setWide(m.matches);
    read();
    m.addEventListener("change", read);
    return () => m.removeEventListener("change", read);
  }, []);
  return wide;
}
