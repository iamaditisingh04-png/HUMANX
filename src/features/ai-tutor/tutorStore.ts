"use client";

import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import { getTopic, type TopicKey } from "@/data/topics";
import { newId } from "@/lib/browserStorage";
import type { TutorAnswer, TutorContext } from "./types";

export type { SourceLink, TutorAnswer, TutorContext, TutorLevel } from "./types";

export interface TutorMessage {
  id: string;
  role: "user" | "tutor";
  /** The student's question. */
  text?: string;
  answer?: TutorAnswer;
  /** "live" = written by the AI; "demo" = assembled from HUMANX's own content. */
  mode?: "live" | "demo";
  status?: "thinking" | "writing" | "done" | "stopped" | "failed";
  error?: string;
  /** What the student was looking at when asking. */
  context?: TutorContext;
  /** Whether trying again could help (a missing key will not fix itself). */
  canRetry?: boolean;
  /** What happened when HUMANX carried out an action from this answer. */
  outcome?: { ok: boolean; text: string; highlight?: boolean };
}

export interface Conversation {
  id: string;
  title: string;
  at: number;
  messages: TutorMessage[];
}

interface TutorState {
  /** The side panel. */
  open: boolean;
  diseaseId: string | null;
  /** A subject picked by hand, for pages without a 3D selection. */
  focus: TopicKey | null;
  /** What a page without a 3D view is about (a paper's structure, a research topic). Set by that page, never saved. */
  pageTopic: TopicKey | null;
  /** A knowledge check to show in place of the conversation. */
  quiz: { topic: TopicKey; key: number } | null;
  /** The answered Challenge Arena question on screen. Never an open one, so asking can't leak its answer. */
  challenge: NonNullable<TutorContext["challenge"]> | null;
  conversations: Conversation[];
  activeId: string | null;
  /** Keep conversations on this device after the tab is closed. Off unless the student turns it on. */
  keep: boolean;
  /** A question another feature (a course's tutor block) asks on the student's behalf when they click it. */
  queued: string | null;
  setOpen: (open: boolean) => void;
  askInTutor: (question: string, focus?: TopicKey | null) => void;
  setDisease: (id: string | null) => void;
  setFocus: (focus: TopicKey | null) => void;
  setPageTopic: (topic: TopicKey | null) => void;
  setQuiz: (topic: TopicKey | null) => void;
  setKeep: (keep: boolean) => void;
  startNew: () => void;
  openConversation: (id: string) => void;
  /** Adds messages to the open conversation, starting one if needed. Returns its id. */
  push: (messages: TutorMessage[]) => string;
  update: (id: string, patch: Partial<TutorMessage>) => void;
  /** Both return a function that puts things back. */
  remove: (id: string) => () => void;
  clear: () => () => void;
}

const KEY = "humanx-conversations";
const MAX_CONVERSATIONS = 30;

/**
 * Conversations live in sessionStorage (gone when the tab closes) and are copied to localStorage
 * only while "keep" is on. Writes are grouped, because a streamed answer updates many times a second.
 */
let pending: { value: string; timer: ReturnType<typeof setTimeout> } | null = null;
function write(value: string) {
  try {
    sessionStorage.setItem(KEY, value);
    if ((JSON.parse(value) as { state?: { keep?: boolean } }).state?.keep) localStorage.setItem(KEY, value);
    else localStorage.removeItem(KEY);
  } catch {
    // Blocked or full: the conversation still works until the page is closed.
  }
}
const flush = () => {
  if (!pending) return;
  clearTimeout(pending.timer);
  write(pending.value);
  pending = null;
};
const storage: StateStorage = {
  getItem: () => {
    try {
      return sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY);
    } catch {
      return null;
    }
  },
  setItem: (_, value) => {
    if (pending) clearTimeout(pending.timer);
    pending = { value, timer: setTimeout(flush, 400) };
  },
  removeItem: () => {},
};

export const message = (m: Omit<TutorMessage, "id">): TutorMessage => ({ ...m, id: newId() });

export const useTutorStore = create<TutorState>()(
  persist(
    (set, get) => ({
      open: false,
      diseaseId: null,
      focus: null,
      pageTopic: null,
      quiz: null,
      challenge: null,
      conversations: [],
      activeId: null,
      keep: false,
      queued: null,
      setOpen: (open) => set({ open }),
      askInTutor: (question, focus) => set((s) => ({ open: true, queued: question.slice(0, 500), focus: focus === undefined ? s.focus : focus, quiz: null })),
      setDisease: (diseaseId) => set((s) => (s.diseaseId === diseaseId ? s : { diseaseId })),
      setFocus: (focus) => set({ focus }),
      setPageTopic: (pageTopic) => set((s) => (s.pageTopic === pageTopic ? s : { pageTopic })),
      setQuiz: (topic) => set((s) => ({ quiz: topic ? { topic, key: (s.quiz?.key ?? 0) + 1 } : null })),
      setKeep: (keep) => set({ keep }),
      startNew: () => set({ activeId: null, quiz: null }),
      openConversation: (activeId) => set({ activeId, quiz: null }),
      push: (messages) => {
        const s = get();
        const open = s.conversations.find((c) => c.id === s.activeId);
        if (open) {
          const next = { ...open, at: Date.now(), messages: [...open.messages, ...messages] };
          set({ conversations: [next, ...s.conversations.filter((c) => c.id !== open.id)] });
          return open.id;
        }
        const title = messages.find((m) => m.text)?.text ?? "Conversation";
        const created: Conversation = { id: newId(), title: title.length > 60 ? `${title.slice(0, 57).trimEnd()}…` : title, at: Date.now(), messages };
        set({ conversations: [created, ...s.conversations].slice(0, MAX_CONVERSATIONS), activeId: created.id });
        return created.id;
      },
      update: (id, patch) =>
        set((s) => ({ conversations: s.conversations.map((c) => (c.messages.some((m) => m.id === id) ? { ...c, messages: c.messages.map((m) => (m.id === id ? { ...m, ...patch } : m)) } : c)) })),
      remove: (id) => {
        const { conversations, activeId } = get();
        set({ conversations: conversations.filter((c) => c.id !== id), activeId: activeId === id ? null : activeId });
        return () => set({ conversations, activeId });
      },
      clear: () => {
        const { conversations, activeId } = get();
        set({ conversations: [], activeId: null });
        return () => set({ conversations, activeId });
      },
    }),
    {
      name: KEY,
      version: 1,
      skipHydration: true,
      storage: createJSONStorage(() => storage),
      partialize: ({ conversations, activeId, keep, focus }) => ({ conversations, activeId, keep, focus }),
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<TutorState>;
        // An answer that was still arriving when the page closed will never finish: say so.
        const conversations = (Array.isArray(s.conversations) ? s.conversations : [])
          .filter((c) => typeof c?.id === "string" && Array.isArray(c.messages))
          .map((c) => ({ ...c, messages: c.messages.map((m) => (m.status === "thinking" || m.status === "writing" ? { ...m, status: "stopped" as const } : m)) }));
        return { ...current, conversations, activeId: s.activeId ?? null, keep: s.keep === true, focus: getTopic(s.focus)?.key ?? null };
      },
    },
  ),
);

let started = false;
export function loadConversations() {
  if (started || typeof window === "undefined") return;
  started = true;
  void useTutorStore.persist.rehydrate();
  window.addEventListener("pagehide", flush);
}

export const activeConversation = (s: TutorState) => s.conversations.find((c) => c.id === s.activeId) ?? null;
