"use client";

import { useLayoutEffect, type RefObject } from "react";

const positions = new Map<string, number>();

/**
 * Keeps a scroll container where the reader left it when they come back to it
 * (closing a detail, switching tabs, or returning to the page in the same session).
 */
export function useScrollMemory(ref: RefObject<HTMLElement | null>, key: string) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.scrollTop = positions.get(key) ?? 0;
    const save = () => positions.set(key, el.scrollTop);
    el.addEventListener("scroll", save, { passive: true });
    return () => el.removeEventListener("scroll", save);
  }, [ref, key]);
}
