"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Counter that increases whenever `value` changes to something truthy — use it as the
 * `trigger` of <PulseRing/> to confirm a selection or activation.
 */
export function usePulseKey(value: unknown): number {
  const [key, setKey] = useState(0);
  const prev = useRef(value);
  useEffect(() => {
    if (value && value !== prev.current) setKey((k) => k + 1);
    prev.current = value;
  }, [value]);
  return key;
}

/**
 * A single expanding ring that confirms an action. Place inside a `relative` element.
 * Remounts on every new trigger; the CSS animation is disabled under reduced motion.
 */
export function PulseRing({ trigger, className = "" }: { trigger: number; className?: string }) {
  if (trigger === 0) return null;
  return <span key={trigger} aria-hidden className={`hx-pulse-ring ${className}`} />;
}
