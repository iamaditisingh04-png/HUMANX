"use client";

import { useEffect, type RefObject } from "react";
import { animate, useMotionValue, type MotionValue } from "framer-motion";
import { prefersReducedMotion } from "@/lib/motion";

/** Diminishing resistance: the further you pull, the less it moves (max ≈ `limit` px). */
const rubber = (distance: number, limit: number) => (1 - 1 / (Math.abs(distance) * 0.55 / limit + 1)) * limit * Math.sign(distance);

/**
 * Elastic overscroll for wheel/trackpad scrolling on desktop (touch devices already have
 * native bounce). When a scroll container is pushed past its top or bottom edge its content
 * stretches a few pixels with increasing resistance, then springs back once the wheel stops.
 * Returns a motion value to apply as `y` on the container's content.
 */
export function useRubberBand(ref: RefObject<HTMLElement | null>, limit = 28): MotionValue<number> {
  const y = useMotionValue(0);

  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    let pull = 0;
    let idle: ReturnType<typeof setTimeout> | undefined;
    let settle: ReturnType<typeof animate> | undefined;

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return; // pinch-zoom
      const atTop = el.scrollTop <= 0 && e.deltaY < 0;
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1 && e.deltaY > 0;
      if (!atTop && !atBottom) {
        if (pull !== 0) {
          pull = 0;
          settle = animate(y, 0, { type: "spring", stiffness: 420, damping: 34 });
        }
        return;
      }
      settle?.stop();
      pull -= e.deltaY;
      y.set(rubber(pull, limit));
      clearTimeout(idle);
      idle = setTimeout(() => {
        pull = 0;
        settle = animate(y, 0, { type: "spring", stiffness: 380, damping: 26 });
      }, 90);
    };

    el.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      el.removeEventListener("wheel", onWheel);
      clearTimeout(idle);
      settle?.stop();
    };
  }, [ref, limit, y]);

  return y;
}
