"use client";

import { useRef, useState } from "react";
import { animate, motion, useMotionValue, useTransform, useVelocity, useSpring, type MotionValue } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { prefersReducedMotion, spring } from "@/lib/motion";

/** How a card sits in depth, from how far its centre is from the middle (in cards). */
function Slide({ x, index, pitch, tilt, active, children }: { x: MotionValue<number>; index: number; pitch: number; tilt: MotionValue<number>; active: boolean; children: React.ReactNode }) {
  const offset = useTransform(x, (v) => v / pitch + index);
  const scale = useTransform(offset, (o) => 1 - Math.min(Math.abs(o), 2) * 0.09);
  const opacity = useTransform(offset, (o) => 1 - Math.min(Math.abs(o), 2) * 0.38);
  return (
    <motion.li style={{ scale, opacity, rotateY: tilt, width: pitch - 12 }} aria-hidden={!active} inert={!active} className="shrink-0">
      {children}
    </motion.li>
  );
}

/**
 * Horizontal carousel with depth: the centred card is full size, neighbours sit back and dim.
 * Swipe or drag (cards tilt slightly with the speed of the swipe), use the arrows, or the
 * keyboard. Tilt is off when reduced motion is requested.
 */
export function DepthCarousel<T>({
  items,
  render,
  label,
  keyOf,
  cardWidth = 280,
  onChange,
  initial = 0,
}: {
  items: readonly T[];
  render: (item: T, active: boolean) => React.ReactNode;
  label: string;
  keyOf: (item: T) => string;
  cardWidth?: number;
  onChange?: (index: number) => void;
  initial?: number;
}) {
  const pitch = cardWidth + 12;
  const [index, setIndex] = useState(initial);
  const x = useMotionValue(-initial * pitch);
  const velocity = useSpring(useVelocity(x), { stiffness: 220, damping: 32 });
  const tilt = useTransform(velocity, [-1600, 0, 1600], prefersReducedMotion() ? [0, 0, 0] : [10, 0, -10]);
  const root = useRef<HTMLDivElement>(null);

  const go = (to: number) => {
    const i = Math.max(0, Math.min(items.length - 1, to));
    setIndex(i);
    onChange?.(i);
    if (prefersReducedMotion()) x.set(-i * pitch);
    else animate(x, -i * pitch, spring.soft);
  };
  const arrow = "grid h-10 w-10 place-items-center rounded-control border border-line-strong text-slate-300 transition-colors enabled:hover:border-accent/50 enabled:hover:text-slate-50 disabled:opacity-30";

  return (
    <div
      ref={root}
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(index + 1);
        else if (e.key === "ArrowLeft") go(index - 1);
        else return;
        e.preventDefault();
      }}
    >
      <div className="overflow-hidden" style={{ perspective: 900 }}>
        <motion.ul
          drag="x"
          dragConstraints={{ left: -(items.length - 1) * pitch, right: 0 }}
          dragElastic={0.12}
          onDragEnd={(_, i) => go(Math.round(-(x.get() + i.velocity.x * 0.12) / pitch))}
          style={{ x, paddingLeft: `calc(50% - ${cardWidth / 2}px)` }}
          className="flex touch-pan-y cursor-grab gap-3 active:cursor-grabbing"
        >
          {items.map((item, i) => (
            <Slide key={keyOf(item)} x={x} index={i} pitch={pitch} tilt={tilt} active={i === index}>
              {render(item, i === index)}
            </Slide>
          ))}
        </motion.ul>
      </div>
      <div className="mt-4 flex items-center justify-center gap-4">
        <button type="button" aria-label="Previous" disabled={index === 0} onClick={() => go(index - 1)} className={arrow}>
          <ChevronLeft size={16} />
        </button>
        <p aria-live="polite" className="min-w-16 text-center text-[13px] tabular-nums text-slate-400">
          {index + 1} of {items.length}
        </p>
        <button type="button" aria-label="Next" disabled={index === items.length - 1} onClick={() => go(index + 1)} className={arrow}>
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
