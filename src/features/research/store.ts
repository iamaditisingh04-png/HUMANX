"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { safeStorage } from "@/lib/browserStorage";
import { toast } from "@/components/ui/toast";
import { useAccount } from "@/features/progress/account";
import type { Paper } from "@/lib/research/types";
import type { SystemId } from "@/types/anatomy";
import { EMPTY_LIBRARY, LIMIT, mergeLibraries, newLibraryId, readLibrary, savedFrom, type Library, type Passage } from "./library";

/**
 * The research library in this browser, plus the papers chosen for comparison. Signed-in students'
 * libraries are also kept in their account (see `startLibrarySync`).
 */
interface ResearchState extends Library {
  ready: boolean;
  compare: string[];
  sync: "local" | "syncing" | "synced" | "failed";
  save: (p: Paper, topic?: string | null, system?: SystemId | null) => void;
  unsave: (id: string) => void;
  edit: (id: string, change: { note?: string; system?: SystemId | null; topic?: string | null }) => void;
  createCollection: (name: string, system: SystemId | null) => string;
  renameCollection: (id: string, name: string) => void;
  deleteCollection: (id: string) => void;
  toggleInCollection: (collectionId: string, paperId: string) => void;
  addPassage: (p: Omit<Passage, "id" | "at">) => void;
  removePassage: (id: string) => void;
  read: (paperId: string, title: string) => void;
  searched: (params: string, label: string) => void;
  explored: (topicId: string) => void;
  clearHistory: () => void;
  toggleCompare: (id: string) => void;
  clearCompare: () => void;
}

const KEY = "humanx-research";
export const MAX_COMPARE = 4;
const libraryOf = ({ papers, collections, passages, reading, searches, topics, removed }: Library): Library => ({ papers, collections, passages, reading, searches, topics, removed });

export const useResearch = create<ResearchState>()(
  persist(
    (set, get) => ({
      ...EMPTY_LIBRARY,
      ready: false,
      compare: [],
      sync: "local",
      save: (p, topic = null, system = null) => {
        if (get().papers[p.id]) return;
        if (Object.keys(get().papers).length >= LIMIT.papers) return void toast(`Your library holds up to ${LIMIT.papers} papers. Remove some to save more.`, { tone: "error" });
        set((s) => ({ papers: { ...s.papers, [p.id]: savedFrom(p, Date.now(), topic, system) } }));
      },
      unsave: (id) =>
        set((s) => {
          const papers = { ...s.papers };
          delete papers[id];
          const now = Date.now();
          return { papers, collections: s.collections.map((c) => (c.paperIds.includes(id) ? { ...c, paperIds: c.paperIds.filter((x) => x !== id), updatedAt: now } : c)), removed: { ...s.removed, [`paper:${id}`]: now } };
        }),
      edit: (id, change) =>
        set((s) => {
          const p = s.papers[id];
          if (!p) return {};
          return { papers: { ...s.papers, [id]: { ...p, ...change, note: change.note !== undefined ? change.note.slice(0, LIMIT.note) : p.note, updatedAt: Date.now() } } };
        }),
      createCollection: (name, system) => {
        const id = newLibraryId();
        set((s) => ({ collections: [...s.collections, { id, name: name.trim().slice(0, LIMIT.name), system, paperIds: [], updatedAt: Date.now() }].slice(0, LIMIT.collections) }));
        return id;
      },
      renameCollection: (id, name) => set((s) => ({ collections: s.collections.map((c) => (c.id === id ? { ...c, name: name.trim().slice(0, LIMIT.name) || c.name, updatedAt: Date.now() } : c)) })),
      deleteCollection: (id) => set((s) => ({ collections: s.collections.filter((c) => c.id !== id), removed: { ...s.removed, [`collection:${id}`]: Date.now() } })),
      toggleInCollection: (cid, pid) =>
        set((s) => ({
          collections: s.collections.map((c) => (c.id === cid ? { ...c, paperIds: c.paperIds.includes(pid) ? c.paperIds.filter((x) => x !== pid) : [...c.paperIds, pid], updatedAt: Date.now() } : c)),
        })),
      addPassage: (p) => set((s) => ({ passages: [{ ...p, text: p.text.slice(0, LIMIT.passage), id: newLibraryId(), at: Date.now() }, ...s.passages].slice(0, LIMIT.passages) })),
      removePassage: (id) => set((s) => ({ passages: s.passages.filter((p) => p.id !== id), removed: { ...s.removed, [`passage:${id}`]: Date.now() } })),
      read: (paperId, title) => set((s) => ({ reading: [{ paperId, title, at: Date.now() }, ...s.reading.filter((r) => r.paperId !== paperId)].slice(0, LIMIT.reading) })),
      searched: (params, label) => set((s) => ({ searches: [{ params, label, at: Date.now() }, ...s.searches.filter((r) => r.params !== params)].slice(0, LIMIT.searches) })),
      explored: (id) => set((s) => ({ topics: [{ id, at: Date.now() }, ...s.topics.filter((t) => t.id !== id)].slice(0, LIMIT.topics) })),
      clearHistory: () => set({ reading: [], searches: [], topics: [] }),
      toggleCompare: (id) =>
        set((s) => {
          if (s.compare.includes(id)) return { compare: s.compare.filter((x) => x !== id) };
          if (s.compare.length >= MAX_COMPARE) {
            toast(`Compare up to ${MAX_COMPARE} papers at a time.`);
            return {};
          }
          return { compare: [...s.compare, id] };
        }),
      clearCompare: () => set({ compare: [] }),
    }),
    {
      name: KEY,
      version: 1,
      skipHydration: true,
      storage: createJSONStorage(() => safeStorage(() => toast("Your browser is not saving data. Your research library will be lost when you close this page.", { tone: "error" }))),
      partialize: (s) => ({ ...libraryOf(s), compare: s.compare }),
      merge: (saved, current) => {
        const o = (saved ?? {}) as { compare?: unknown };
        return { ...current, ...readLibrary(saved), compare: Array.isArray(o.compare) ? (o.compare.filter((x) => typeof x === "string").slice(0, MAX_COMPARE) as string[]) : [] };
      },
    },
  ),
);

let started = false;
/** Reads the library once (and again when another HUMANX tab changes it), then keeps the account copy in step. */
export function loadResearch() {
  if (started || typeof window === "undefined") return;
  started = true;
  const read = () => void Promise.resolve(useResearch.persist.rehydrate()).then(() => useResearch.setState({ ready: true }));
  read();
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) read();
  });
  startLibrarySync();
}

function startLibrarySync() {
  let pulled = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let last = "";

  const push = async () => {
    const body = JSON.stringify({ library: libraryOf(useResearch.getState()) });
    if (body === last) return;
    useResearch.setState({ sync: "syncing" });
    const res = await fetch("/api/research/library", { method: "PUT", headers: { "Content-Type": "application/json" }, body }).catch(() => null);
    if (res?.ok) last = body;
    useResearch.setState({ sync: res?.ok ? "synced" : "failed" });
  };

  const pull = async () => {
    useResearch.setState({ sync: "syncing" });
    const res = await fetch("/api/research/library").catch(() => null);
    if (!res?.ok) return useResearch.setState({ sync: "failed" });
    const { library } = (await res.json()) as { library: unknown };
    const merged = mergeLibraries(libraryOf(useResearch.getState()), readLibrary(library));
    useResearch.setState({ ...merged });
    pulled = true;
    await push();
  };

  const signedIn = () => useAccount.getState().status === "signed-in";
  useAccount.subscribe((s, prev) => {
    if (s.status === "signed-in" && prev.status !== "signed-in" && useResearch.getState().ready) void pull();
    if (s.status !== "signed-in") {
      pulled = false;
      useResearch.setState({ sync: "local" });
    }
  });
  useResearch.subscribe((s, prev) => {
    if (s.ready && !prev.ready && signedIn()) return void pull();
    if (!pulled || !signedIn()) return;
    if (s.papers === prev.papers && s.collections === prev.collections && s.passages === prev.passages && s.reading === prev.reading && s.searches === prev.searches && s.topics === prev.topics) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void push(), 1500);
  });
}
