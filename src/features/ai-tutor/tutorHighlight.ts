"use client";

import { useGuideStore } from "@/features/tour-guide/guideStore";
import { useAnatomyStore } from "@/lib/store";

/** Structures the tutor highlighted, so that highlight (and no other) can be taken away again. */
let mine: string | null = null;

export function setTutorHighlight(ids: string[]) {
  mine = ids.join();
  useAnatomyStore.getState().setHighlight(ids);
}
export function clearTutorHighlight() {
  if (mine === null) return;
  if (useAnatomyStore.getState().highlightIds.join() === mine) useAnatomyStore.getState().setHighlight([]);
  mine = null;
}

/** While the explorer is open: choosing another structure, or leaving, ends the tutor's highlight. */
export function watchTutorHighlight() {
  const stop = useAnatomyStore.subscribe((s, p) => {
    if (mine !== null && s.selectedId && s.selectedId !== p.selectedId && !useGuideStore.getState().active) clearTutorHighlight();
  });
  return () => {
    stop();
    clearTutorHighlight();
  };
}
