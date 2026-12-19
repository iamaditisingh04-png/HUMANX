import { create } from "zustand";
import type { Axis } from "../labStore";
import type { Section } from "./slicer";

/** Latest computed section, shared by the cut face in the scene and the 2D section view. */
export const useSectionStore = create<{
  section: Section | null;
  ranges: Record<Axis, [number, number]> | null;
  /** Bounding-box centre of each structure, for "cut through" presets. */
  centres: Record<string, [number, number, number]>;
}>(() => ({
  section: null,
  ranges: null,
  centres: {},
}));
