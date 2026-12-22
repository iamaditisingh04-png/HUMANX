import { TOURS, type TourId } from "@/features/tour-guide/tourSteps";
import { PATHS } from "./paths";

/** Unfinished activities a student can pick up again. Checked on both sides, like events. */
export type ResumePoint =
  | { activity: "tour"; state: { tourId: TourId; step: number; world: "explorer" | "immersive"; at: number } }
  | { activity: "path"; state: { pathId: string; at: number } };

const time = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : Date.now());

export function readResume(activity: unknown, state: unknown): ResumePoint | null {
  if (!state || typeof state !== "object") return null;
  const s = state as Record<string, unknown>;
  if (activity === "tour") {
    const tourId = s.tourId as TourId;
    if (typeof tourId !== "string" || !Object.hasOwn(TOURS, tourId)) return null;
    const steps = tourStepCount(tourId);
    const step = typeof s.step === "number" && Number.isInteger(s.step) && s.step >= 0 && s.step < steps ? s.step : null;
    if (step === null) return null;
    return { activity, state: { tourId, step, world: s.world === "immersive" ? "immersive" : "explorer", at: time(s.at) } };
  }
  if (activity === "path") {
    const pathId = s.pathId;
    if (typeof pathId !== "string" || !PATHS.some((p) => p.id === pathId)) return null;
    return { activity, state: { pathId, at: time(s.at) } };
  }
  return null;
}

export const tourStepCount = (id: TourId) => TOURS[id].steps.length;

/** Where a resume point opens. */
export function resumeHref(p: ResumePoint): string {
  if (p.activity === "tour") return `/${p.state.world}?tour=${p.state.tourId}&step=${p.state.step}`;
  return `/learning?path=${p.state.pathId}`;
}
