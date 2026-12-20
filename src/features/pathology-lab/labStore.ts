"use client";

import { create } from "zustand";
import type { ChallengeKind } from "./questions";

/** "body" = the normal 3D anatomy with affected structures highlighted; "mechanism" = the simplified simulation. */
export type LabView = "body" | "mechanism";
export type Comparison = "healthy" | "affected" | "compare";
export type LabPanel = "learn" | "investigate" | "tour" | "challenge";

export interface LabProgress {
  /** Best assessment score (0–1) per finished investigation. */
  investigated: Record<string, number>;
  tours: string[];
  challenges: Partial<Record<ChallengeKind, { asked: number; correct: number }>>;
}

const NONE: LabProgress = { investigated: {}, tours: [], challenges: {} };
const KEY = "humanx-pathology-progress";

function save(progress: LabProgress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    // Storage can be blocked; progress then lasts for this visit only.
  }
  return { progress };
}

interface LabState {
  panel: LabPanel;
  view: LabView;
  mode: Comparison;
  /** Stage of change shown on the affected side, 0–1. */
  stage: number;
  /** The stage slider is advancing by itself. */
  playing: boolean;
  /** Moving blood, air or urine. */
  flow: boolean;
  annotation: string | null;
  /** Hides names and numbers while a learner is asked to read the picture. */
  quiz: boolean;
  resetKey: number;
  /** Changes whenever the body should return to the condition's starting view. */
  sceneKey: number;
  /** Structures a tour or question puts in focus; null = the condition's own highlight. */
  focus: string[] | null;
  progress: LabProgress;
  setPanel: (panel: LabPanel) => void;
  setView: (view: LabView) => void;
  setMode: (mode: Comparison) => void;
  setStage: (stage: number) => void;
  setPlaying: (playing: boolean) => void;
  setFlow: (flow: boolean) => void;
  annotate: (id: string | null) => void;
  setQuiz: (quiz: boolean) => void;
  setFocus: (focus: string[] | null) => void;
  resetView: () => void;
  /** Back to the starting view for a newly opened condition. */
  openCondition: () => void;
  loadProgress: () => void;
  clearProgress: () => void;
  finishInvestigation: (id: string, score: number) => void;
  finishTour: (id: string) => void;
  recordAnswer: (kind: ChallengeKind, correct: boolean) => void;
}

export const useLabStore = create<LabState>((set, get) => ({
  panel: "learn",
  view: "body",
  mode: "affected",
  stage: 0.6,
  playing: false,
  flow: true,
  annotation: null,
  quiz: false,
  resetKey: 0,
  sceneKey: 0,
  focus: null,
  progress: NONE,
  setPanel: (panel) => set({ panel, quiz: false, playing: false }),
  setView: (view) => set((s) => ({ view, mode: view === "body" && s.mode === "compare" ? "affected" : s.mode, playing: false, annotation: null })),
  setMode: (mode) => set({ mode, annotation: null, playing: false }),
  setStage: (stage) => set((s) => ({ stage, mode: s.mode === "healthy" ? "affected" : s.mode })),
  setPlaying: (playing) => set((s) => ({ playing, mode: playing && s.mode === "healthy" ? "affected" : s.mode, stage: playing && s.stage >= 0.995 ? 0 : s.stage })),
  setFlow: (flow) => set({ flow }),
  annotate: (annotation) => set({ annotation }),
  setQuiz: (quiz) => set({ quiz, annotation: null }),
  setFocus: (focus) => set({ focus }),
  resetView: () => set((s) => ({ resetKey: s.resetKey + 1, annotation: null })),
  openCondition: () => set((s) => ({ view: "body", mode: "affected", stage: 0.6, playing: false, annotation: null, quiz: false, focus: null, sceneKey: s.sceneKey + 1 })),
  loadProgress: () => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) set({ progress: { ...NONE, ...(JSON.parse(raw) as Partial<LabProgress>) } });
    } catch {
      // Unreadable progress is ignored; the learner starts fresh.
    }
  },
  clearProgress: () => set(save(NONE)),
  finishInvestigation: (id, score) => {
    const { progress } = get();
    set(save({ ...progress, investigated: { ...progress.investigated, [id]: Math.max(score, progress.investigated[id] ?? 0) } }));
  },
  finishTour: (id) => {
    const { progress } = get();
    if (!progress.tours.includes(id)) set(save({ ...progress, tours: [...progress.tours, id] }));
  },
  recordAnswer: (kind, correct) => {
    const { progress } = get();
    const was = progress.challenges[kind] ?? { asked: 0, correct: 0 };
    set(save({ ...progress, challenges: { ...progress.challenges, [kind]: { asked: was.asked + 1, correct: was.correct + (correct ? 1 : 0) } } }));
  },
}));
