"use client";

import { useFrame } from "@react-three/fiber";
import { Vector3 } from "three";
import type { SimulationId } from "@/data/pathology";
import { useLabStore } from "../labStore";
import { SPECS, type SimulationSpec } from "../simulation/specs";

type Point = [number, number, number];

export const GAP = 0.6;
/** Stone labels are written along the tube; that drawing is turned a quarter to run downwards. */
export const place = (sim: SimulationId, [x, y, z]: Point): Point => (sim === "stone" ? [y, -x, z] : [x, y, z]);
/** Where the changed drawing sits when both are shown (the healthy one mirrors it). */
export const changedOffset = ({ compare, size }: SimulationSpec, both: boolean): [number, number] =>
  !both ? [0, 0] : compare === "row" ? [(size[0] + GAP) / 2, 0] : [0, -(size[1] + GAP) / 2];

/** Label elements and the scene point each one follows. */
type Drift = (stage: number) => [number, number];
const anchors = new Map<HTMLElement, { point: Point; drift?: Drift }>();
const follow = (point: Point, drift?: Drift) => (el: HTMLElement | null) => {
  if (!el) return;
  anchors.set(el, { point, drift });
  return () => void anchors.delete(el);
};

const v = new Vector3();
/** Inside the canvas: keeps each label on its point without re-rendering React. */
export function LabelProjector() {
  useFrame(({ camera, size }) => {
    const { mode, stage } = useLabStore.getState();
    for (const [el, { point, drift }] of anchors) {
      v.set(...point);
      const [dx, dy] = drift?.(mode === "healthy" ? 0 : stage) ?? [0, 0];
      v.x += dx;
      v.y += dy;
      v.project(camera);
      const x = ((v.x + 1) / 2) * size.width;
      // Near the right edge the text moves to the other side of its point.
      el.dataset.flip = String(x + el.offsetWidth > size.width);
      el.style.transform = `translate(${x}px, ${((1 - v.y) / 2) * size.height}px)`;
      el.style.visibility = "visible";
    }
  });
  return null;
}

/** Outside the canvas: the labels themselves, as ordinary buttons in reading order. */
export function LabelOverlay({ sim }: { sim: SimulationId }) {
  const mode = useLabStore((s) => s.mode);
  const quiz = useLabStore((s) => s.quiz);
  const active = useLabStore((s) => s.annotation);
  const spec = SPECS[sim];
  // A string, so the slider only re-renders this when a label appears or goes.
  const shown = useLabStore((s) => spec.annotations.filter((a) => !a.from || (s.mode !== "healthy" && s.stage >= a.from)).map((a) => a.id).join());
  if (quiz) return null;
  const both = mode === "compare";
  const [ox, oy] = changedOffset(spec, both);
  const [w, h] = spec.size;
  const captions: [string, Point][] = both
    ? [
        ["Healthy", [-ox - (oy ? w / 2 : 0.35), -oy + h / 2 + 0.28, 0]],
        ["Changed", [ox - (oy ? w / 2 : 0.35), oy + h / 2 + 0.28, 0]],
      ]
    : [];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {captions.map(([text, p]) => (
        <p key={`${sim}-${text}`} ref={follow(p)} style={{ visibility: "hidden" }} className="absolute left-0 top-0">
          <span
            className={`block -translate-y-1/2 whitespace-nowrap rounded-xs border bg-ink-950/90 px-2 py-1 text-[12px] font-medium leading-none ${text === "Healthy" ? "border-success/50 text-emerald-100" : "border-warning/50 text-amber-100"}`}
          >
            {text}
          </span>
        </p>
      ))}
      {spec.annotations
        .filter((a) => shown.split(",").includes(a.id))
        .map((a) => {
          const [x, y, z] = place(sim, a.at);
          const on = active === a.id;
          return (
            <button
              key={`${a.id}-${both}`}
              ref={follow([x + ox, y + oy, z], a.drift)}
              type="button"
              aria-pressed={on}
              style={{ visibility: "hidden" }}
              onClick={() => useLabStore.getState().annotate(on ? null : a.id)}
              className="group pointer-events-auto absolute left-0 top-0"
            >
              <span className="flex min-h-8 -translate-x-[7px] -translate-y-1/2 items-center group-data-[flip=true]:translate-x-[calc(7px-100%)] group-data-[flip=true]:flex-row-reverse gap-1.5 whitespace-nowrap">
                <span className={`h-3.5 w-3.5 shrink-0 rounded-full border-2 transition-colors ${on ? "border-white bg-accent" : "border-ink-950 bg-slate-100 group-hover:bg-accent"}`} />
                <span className={`rounded-xs px-2 py-1 text-[12px] leading-none transition-colors ${on ? "bg-accent text-[#06141a]" : "bg-ink-950/85 text-slate-100 group-hover:text-accent"}`}>{a.label}</span>
              </span>
            </button>
          );
        })}
    </div>
  );
}
