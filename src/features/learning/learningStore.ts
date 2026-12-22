"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { toast } from "@/components/ui/toast";
import type { TopicKey } from "@/data/topics";
import type { SourceLink, TutorLevel } from "@/features/ai-tutor/types";
import { newId, safeStorage } from "@/lib/browserStorage";
import { readRecord, type Attempt, type LearningRecord, type Note } from "./record";

export type { Attempt, Lesson, Note, NoteOrigin } from "./record";

const EMPTY: LearningRecord = { level: "beginner", plan: [], explored: {}, bookmarks: [], lessons: {}, attempts: [], notes: [] };

export const LIMITS = { noteBody: 8000, noteTitle: 120, notes: 300 };

interface LearningState extends LearningRecord {
  /** False until the saved record has been read, so "nothing yet" is never shown too early. */
  ready: boolean;
  setLevel: (level: TutorLevel) => void;
  togglePlan: (key: TopicKey) => void;
  visit: (key: TopicKey) => void;
  toggleBookmark: (base: string) => boolean;
  completeLesson: (id: string, title: string, topic: TopicKey | null) => void;
  recordQuiz: (a: Omit<Attempt, "at">) => void;
  /** Null when the notebook is full. */
  addNote: (n: Pick<Note, "title" | "body" | "system" | "topic" | "origin"> & { sources?: SourceLink[] }) => Note | null;
  updateNote: (id: string, patch: Partial<Pick<Note, "title" | "body" | "system">>) => void;
  deleteNote: (id: string) => void;
  restoreNote: (n: Note) => void;
  clearProgress: () => () => void;
}

const KEY = "humanx-learning";

export const useLearningStore = create<LearningState>()(
  persist(
    (set, get) => ({
      ...EMPTY,
      ready: false,
      setLevel: (level) => set({ level }),
      togglePlan: (key) => set((s) => ({ plan: s.plan.includes(key) ? s.plan.filter((k) => k !== key) : [...s.plan, key] })),
      visit: (key) => set((s) => ({ explored: { ...s.explored, [key]: { count: (s.explored[key]?.count ?? 0) + 1, last: Date.now() } } })),
      toggleBookmark: (base) => {
        const on = !get().bookmarks.includes(base);
        set((s) => ({ bookmarks: on ? [...s.bookmarks, base] : s.bookmarks.filter((b) => b !== base) }));
        return on;
      },
      completeLesson: (id, title, topic) => set((s) => ({ lessons: { ...s.lessons, [id]: { title, topic, at: Date.now() } } })),
      recordQuiz: (a) => set((s) => ({ attempts: [...s.attempts.slice(-199), { ...a, at: Date.now() }] })),
      addNote: (n) => {
        if (get().notes.length >= LIMITS.notes) return null;
        const at = Date.now();
        const note: Note = { ...n, title: n.title.trim().slice(0, LIMITS.noteTitle) || "Untitled note", body: n.body.slice(0, LIMITS.noteBody), sources: n.sources ?? [], id: newId(), createdAt: at, updatedAt: at };
        set((s) => ({ notes: [note, ...s.notes] }));
        return note;
      },
      updateNote: (id, patch) => set((s) => ({ notes: s.notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n)) })),
      deleteNote: (id) => set((s) => ({ notes: s.notes.filter((n) => n.id !== id) })),
      restoreNote: (note) => set((s) => (s.notes.some((n) => n.id === note.id) ? s : { notes: [note, ...s.notes] })),
      clearProgress: () => {
        const { explored, lessons, attempts } = get();
        set({ explored: {}, lessons: {}, attempts: [] });
        return () => set({ explored, lessons, attempts });
      },
    }),
    {
      name: KEY,
      version: 1,
      skipHydration: true, // the server has no saved record; it is read after the page mounts
      storage: createJSONStorage(() => safeStorage(() => toast("Your browser is not saving data. Notes and progress will be lost when you close this page.", { tone: "error" }))),
      partialize: ({ level, plan, explored, bookmarks, lessons, attempts, notes }): LearningRecord => ({ level, plan, explored, bookmarks, lessons, attempts, notes }),
      merge: (saved, current) => ({ ...current, ...readRecord(saved) }),
    },
  ),
);

/** Reads the saved record once, and again whenever another HUMANX tab changes it. */
let started = false;
export function loadLearning() {
  if (started || typeof window === "undefined") return;
  started = true;
  const read = () => void Promise.resolve(useLearningStore.persist.rehydrate()).then(() => useLearningStore.setState({ ready: true }));
  read();
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) read();
  });
}
