"use client";

import { useEffect, useState } from "react";

/** Whether a CSS media query matches, kept current (false during server rendering). */
export function useMedia(query: string) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const m = window.matchMedia(query);
    const read = () => setOn(m.matches);
    read();
    m.addEventListener("change", read);
    return () => m.removeEventListener("change", read);
  }, [query]);
  return on;
}

/** A touch screen as the main pointer: "tap" rather than "click", no hover previews. */
export const useTouch = () => useMedia("(pointer: coarse)");
