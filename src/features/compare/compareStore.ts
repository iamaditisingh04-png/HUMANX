import { create } from "zustand";
import type { AnatomyVariant } from "@/types/anatomy";

/** Which of the two bodies has loaded, and the structures in each. */
export const useCompareStore = create<{ ids: Partial<Record<AnatomyVariant, string[]>> }>(() => ({ ids: {} }));
