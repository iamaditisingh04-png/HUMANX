"use client";

import { create } from "zustand";
import { readResume, type ResumePoint } from "./resume";
import { useProgress } from "./recorder";

/**
 * Where the student left off. Kept on this device and, when signed in, in their account, so a
 * tour started on one computer can be picked up on another. The newest point wins.
 */
const KEY = "humanx-resume";
type Points = { [A in ResumePoint["activity"]]?: Extract<ResumePoint, { activity: A }> };

function readLocal(): Points {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, unknown>;
    const out: Points = {};
    for (const [k, v] of Object.entries(raw)) {
      const p = readResume(k, (v as { state?: unknown })?.state);
      if (p) Object.assign(out, { [p.activity]: p });
    }
    return out;
  } catch {
    return {};
  }
}
function writeLocal(p: Points) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // Not saved; nothing else depends on it.
  }
}

export const useResume = create<{ points: Points }>(() => ({ points: {} }));

let loaded = false;
function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  useResume.setState({ points: readLocal() });
}

const timers: Partial<Record<string, ReturnType<typeof setTimeout>>> = {};
export function saveResume(p: ResumePoint) {
  load();
  const points: Points = { ...useResume.getState().points, [p.activity]: p };
  useResume.setState({ points });
  writeLocal(points);
  if (!useProgress.getState().owner) return;
  clearTimeout(timers[p.activity]);
  timers[p.activity] = setTimeout(() => {
    void fetch("/api/progress/resume", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(p) }).catch(() => undefined);
  }, 1500);
}

export function clearResume(activity: ResumePoint["activity"]) {
  load();
  const points = { ...useResume.getState().points };
  delete points[activity];
  useResume.setState({ points });
  writeLocal(points);
  clearTimeout(timers[activity]);
  if (useProgress.getState().owner) void fetch(`/api/progress/resume?activity=${activity}`, { method: "DELETE" }).catch(() => undefined);
}

/** Reads this device's points, and the account's when signed in (newest wins). */
export async function loadResume(signedIn: boolean) {
  load();
  if (!signedIn) return;
  try {
    const res = await fetch("/api/progress/resume", { cache: "no-store" });
    if (!res.ok) return;
    const body = (await res.json()) as { points?: ResumePoint[] };
    const points = { ...useResume.getState().points };
    for (const raw of body.points ?? []) {
      const p = readResume(raw.activity, raw.state);
      const have = p && points[p.activity];
      if (p && (!have || have.state.at < p.state.at)) Object.assign(points, { [p.activity]: p });
    }
    useResume.setState({ points });
    writeLocal(points);
  } catch {
    // Offline: this device's point is still shown.
  }
}
