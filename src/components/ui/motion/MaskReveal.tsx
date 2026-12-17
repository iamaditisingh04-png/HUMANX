"use client";

import { motion } from "framer-motion";
import { ease } from "@/lib/motion";

/**
 * Text that rises into view word by word from behind a clipping mask.
 * The full string stays in the accessibility tree; the animated words are aria-hidden.
 */
export function MaskReveal({
  text,
  className = "",
  delay = 0,
  step = 0.05,
  as: Tag = "span",
}: {
  text: string;
  className?: string;
  delay?: number;
  step?: number;
  as?: "span" | "h1" | "h2" | "h3" | "p";
}) {
  const words = text.split(" ");
  return (
    <Tag className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden className="inline">
        {words.map((w, i) => (
          // pb/-mb keeps descenders (g, y, p) inside the mask.
          <span key={`${w}-${i}`} className="-mb-[0.12em] inline-block overflow-hidden pb-[0.12em] align-bottom">
            <motion.span
              className="inline-block will-change-transform"
              initial={{ y: "105%" }}
              animate={{ y: "0%" }}
              transition={{ duration: 0.7, ease: ease.out, delay: delay + i * step }}
            >
              {w}
              {i < words.length - 1 ? " " : ""}
            </motion.span>
          </span>
        ))}
      </span>
    </Tag>
  );
}
