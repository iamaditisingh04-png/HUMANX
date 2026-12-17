/**
 * HUMANX motion language. One set of curves and springs used everywhere, so every
 * transition feels like part of the same instrument rather than a collection of effects.
 *
 * - `ease.out`   — entrances and reveals (fast start, long settle).
 * - `ease.inOut` — cinematic wipes and page curtains.
 * - `spring.snap` — press / pulse feedback (immediate, barely overshoots).
 * - `spring.soft` — panels and shared-element expansion.
 * Reduced motion is handled globally by <MotionConfig reducedMotion="user"> (transforms off,
 * opacity kept) plus explicit checks for the WebGL effects.
 */
export const ease = {
  out: [0.16, 1, 0.3, 1] as const,
  inOut: [0.76, 0, 0.24, 1] as const,
  in: [0.7, 0, 0.84, 0] as const,
};

export const spring = {
  snap: { type: "spring", stiffness: 520, damping: 30, mass: 0.6 } as const,
  soft: { type: "spring", stiffness: 260, damping: 32, mass: 0.9 } as const,
};

export const duration = { fast: 0.18, base: 0.32, slow: 0.6, cinematic: 0.9 };

/** Children appear one after another; pair with `revealItem`. */
export const stagger = (step = 0.045, delay = 0) => ({
  hidden: {},
  show: { transition: { staggerChildren: step, delayChildren: delay } },
});

export const revealItem = {
  hidden: { opacity: 0, y: 10, filter: "blur(4px)" },
  show: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: duration.base, ease: ease.out } },
};

/** True when the user asked the OS for reduced motion (safe during SSR). */
export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
