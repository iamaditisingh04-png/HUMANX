"use client";

import { create } from "zustand";
import { baseOf } from "@/data/topics";
import type { SystemId } from "@/types/anatomy";

/** What the lower part of the screen is being used for. Tours and hand tracking keep their own state. */
export type Tool = "systems" | "tours" | "compare" | "check" | "guide" | null;

interface ImmersiveState {
  /** The camera is arriving. Any input ends it. */
  arriving: boolean;
  tool: Tool;
  /** The system being explored; with a structure selected, the way back up. */
  system: SystemId | null;
  /** Only the selected structure is shown. */
  alone: boolean;
  compare: { a: string; b: string; proportional: boolean };
  /** Structures found this visit, without their side. */
  found: string[];
  /** Interface hidden, for looking only. */
  quiet: boolean;
  set: (p: Partial<Pick<ImmersiveState, "arriving" | "tool" | "system" | "alone" | "quiet">>) => void;
  setCompare: (p: Partial<ImmersiveState["compare"]>) => void;
  find: (organId: string) => void;
  enter: () => void;
}

export const useImmersiveStore = create<ImmersiveState>((set) => ({
  arriving: true,
  tool: null,
  system: null,
  alone: false,
  compare: { a: "lung_right", b: "lung_left", proportional: true },
  found: [],
  quiet: false,
  set: (p) => set(p),
  setCompare: (p) => set((s) => ({ compare: { ...s.compare, ...p } })),
  find: (id) => set((s) => (s.found.includes(baseOf(id)) ? s : { found: [...s.found, baseOf(id)] })),
  enter: () => set({ arriving: true, tool: null, system: null, alone: false, quiet: false }),
}));
