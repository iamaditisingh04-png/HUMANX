"use client";

import { useEffect } from "react";
import { openBody, useAnatomyStore } from "@/lib/store";
import type { RoomState, StatePatch } from "./model";
import { canControl, changeView, isFollowing, useRoom } from "./roomStore";

/** Puts a shared view into this browser's 3D scene (only structures that really loaded). */
function applyToScene(st: RoomState, lastSeq: { v: number }) {
  const a = useAnatomyStore.getState();
  const loaded = new Set(a.loadedIds);
  const keep = (ids: string[]) => ids.filter((id) => loaded.has(id));
  a.select(st.selected && loaded.has(st.selected) ? st.selected : null);
  a.setHighlight(keep(st.highlight));
  a.setLayerMode(st.layer);
  useAnatomyStore.setState({ hiddenIds: new Set(keep(st.hidden)), isolatedId: st.isolated && loaded.has(st.isolated) ? st.isolated : null });
  if (st.focus && st.focus.seq !== lastSeq.v) {
    lastSeq.v = st.focus.seq;
    const ids = keep(st.focus.ids);
    if (ids.length) a.sendCamera({ type: "frame", organIds: ids, direction: [0.2, 0.08, 1], zoom: 1.1 });
  }
}

const same = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * Followers: the presenter's view is applied as it changes (camera only on explicit "bring
 * everyone here" commands). Presenter: their own changes to the scene become shared changes,
 * sent at most every 300 ms. Orbiting and zooming are never shared.
 */
export function useSceneSync() {
  const following = useRoom(isFollowing);
  const presenting = useRoom((s) => !!s.state?.presenting && canControl(s));
  const state = useRoom((s) => s.state);
  const loaded = useAnatomyStore((s) => s.loadedIds.length > 0);

  // The body is shared by the whole room, whether or not someone is presenting.
  const variant = state?.variant;
  useEffect(() => {
    if (variant) openBody(variant);
  }, [variant]);

  useEffect(() => {
    if (!following || !state || !loaded) return;
    applyToScene(state, seq);
  }, [following, state, loaded]);

  useEffect(() => {
    if (!presenting) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let pending: StatePatch = {};
    const flush = () => {
      timer = null;
      const patch = pending;
      pending = {};
      if (Object.keys(patch).length) void changeView(patch);
    };
    const unsub = useAnatomyStore.subscribe((a, b) => {
      const st = useRoom.getState().state;
      if (!st) return;
      // Opening another body clears the view by itself; that is not something the presenter did.
      if (a.variant !== b.variant) return;
      if (a.selectedId !== b.selectedId && a.selectedId !== st.selected) pending.selected = a.selectedId;
      if (!same(a.highlightIds, b.highlightIds) && !same(a.highlightIds, st.highlight)) pending.highlight = a.highlightIds;
      if (a.layerMode !== b.layerMode && a.layerMode !== st.layer) pending.layer = a.layerMode;
      if (a.hiddenIds !== b.hiddenIds) pending.hidden = [...a.hiddenIds];
      if (a.isolatedId !== b.isolatedId && a.isolatedId !== st.isolated) pending.isolated = a.isolatedId;
      if (Object.keys(pending).length && !timer) timer = setTimeout(flush, 300);
    });
    return () => {
      unsub();
      if (timer) clearTimeout(timer);
    };
  }, [presenting]);
}
const seq = { v: -1 };

/** "Bring everyone here": a one-off camera command to the structures in view. */
export function bringEveryone(ids: string[]) {
  const st = useRoom.getState().state;
  if (!st || !ids.length) return Promise.resolve("Select a structure first.");
  return changeView({ focus: { ids: ids.slice(0, 12), seq: (st.focus?.seq ?? 0) + 1 } });
}
