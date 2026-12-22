import { create } from "zustand";

/** Longest side of each compared structure in metres, measured from the model. */
export const useSpecimenSizes = create<Record<string, number>>(() => ({}));
