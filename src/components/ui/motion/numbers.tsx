"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { prefersReducedMotion, spring } from "@/lib/motion";

const DIGITS = Array.from({ length: 10 }, (_, i) => i);

/** Number odometer: each digit rolls to its new value. Screen readers get the plain number. */
export function Odometer({ value, suffix = "", className = "" }: { value: number; suffix?: string; className?: string }) {
  const text = String(Math.round(value));
  return (
    <span className={`inline-flex leading-[1.1] tabular-nums ${className}`}>
      <span className="sr-only">
        {text}
        {suffix}
      </span>
      <span aria-hidden className="inline-flex">
        {text.split("").map((c, i) =>
          /\d/.test(c) ? (
            // Keyed from the right so the units column stays the units column when a digit is added.
            <span key={text.length - i} className="inline-block h-[1.1em] overflow-hidden">
              <motion.span className="flex flex-col" initial={false} animate={{ y: `${-Number(c) * 10}%` }} transition={spring.soft}>
                {DIGITS.map((d) => (
                  <span key={d} className="block h-[1.1em]">
                    {d}
                  </span>
                ))}
              </motion.span>
            </span>
          ) : (
            <span key={text.length - i}>{c}</span>
          ),
        )}
        <span className="whitespace-pre">{suffix}</span>
      </span>
    </span>
  );
}

const GLYPHS = "ABCDEFGHIKLMNOPRSTUVXYZ";

/** Text decode: short labels resolve left to right from scrambled letters. The real text stays in the accessibility tree. */
export function TextDecode({ text, className = "" }: { text: string; className?: string }) {
  const [shown, setShown] = useState(text);
  useEffect(() => {
    if (prefersReducedMotion()) {
      setShown(text);
      return;
    }
    const start = performance.now();
    let raf = 0;
    const tick = () => {
      const p = Math.min(1, (performance.now() - start) / 420);
      const solved = Math.floor(p * text.length);
      setShown(text.replace(/\S/g, (c, i: number) => (i < solved ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text]);
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>{shown}</span>
    </span>
  );
}

/** A tick that draws itself, for something genuinely finished. */
export function CheckDraw({ size = 16, label, className = "" }: { size?: number; label?: string; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`hx-check shrink-0 text-success ${className}`}
    >
      <path d="M3 8.5 6.5 12 13 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
