import { isPaperId, DOI } from "@/lib/research/ids";
import { TOPIC_BY_ID } from "@/lib/research/anatomy";
import type { Paper } from "@/lib/research/types";
import type { SystemId } from "@/types/anatomy";

/**
 * A student's research library: saved papers with private notes, collections, bookmarked passages,
 * reading history, past searches and topics. Kept in the browser, and in the student's own account
 * row when signed in (readable only by them). Paper fields are copied from the source record.
 */

export interface SavedPaper {
  id: string;
  title: string;
  authors: string[];
  journal: string | null;
  date: string | null;
  doi: string | null;
  kind: Paper["kind"];
  sourceUrl: string;
  system: SystemId | null;
  /** A HUMANX research topic id. */
  topic: string | null;
  note: string;
  savedAt: number;
  updatedAt: number;
}

export interface Collection {
  id: string;
  name: string;
  system: SystemId | null;
  paperIds: string[];
  updatedAt: number;
}

export interface Passage {
  id: string;
  paperId: string;
  paperTitle: string;
  section: string;
  text: string;
  note: string;
  at: number;
}

export interface Library {
  papers: Record<string, SavedPaper>;
  collections: Collection[];
  passages: Passage[];
  reading: { paperId: string; title: string; at: number }[];
  searches: { params: string; label: string; at: number }[];
  topics: { id: string; at: number }[];
  /** When something was removed, so a removal on one device is not undone by another's copy. */
  removed: Record<string, number>;
}

export const EMPTY_LIBRARY: Library = { papers: {}, collections: [], passages: [], reading: [], searches: [], topics: [], removed: {} };

export const LIMIT = { papers: 500, collections: 60, passages: 400, reading: 60, searches: 30, topics: 20, note: 4000, passage: 600, name: 60 } as const;

const SYSTEMS: readonly SystemId[] = ["skeletal", "muscular", "nervous", "cardiovascular", "respiratory", "digestive", "urinary", "reproductive", "endocrine", "lymphatic", "integumentary"];
const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, max) : "");
const time = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 1.7e12 && v < 4e12 ? Math.floor(v) : 0);
const system = (v: unknown) => (SYSTEMS.includes(v as SystemId) ? (v as SystemId) : null);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const ID = /^[a-z0-9-]{4,40}$/;

function readPaper(v: unknown): SavedPaper | null {
  const o = obj(v);
  const kind = o.kind === "preprint" || o.kind === "book" ? o.kind : "article";
  if (!isPaperId(o.id) || !str(o.title, 400) || !time(o.savedAt)) return null;
  const url = str(o.sourceUrl, 300);
  return {
    id: o.id,
    title: str(o.title, 400),
    authors: Array.isArray(o.authors) ? o.authors.slice(0, 12).map((a) => str(a, 80)).filter(Boolean) : [],
    journal: str(o.journal, 200) || null,
    date: str(o.date, 10) || null,
    doi: typeof o.doi === "string" && DOI.test(o.doi) ? o.doi : null,
    kind,
    sourceUrl: url.startsWith("https://") ? url : "",
    system: system(o.system),
    topic: typeof o.topic === "string" && TOPIC_BY_ID.has(o.topic) ? o.topic : null,
    note: str(o.note, LIMIT.note),
    savedAt: time(o.savedAt),
    updatedAt: time(o.updatedAt) || time(o.savedAt),
  };
}

/** Checks a library from storage or from the network. Anything unreadable is dropped. */
export function readLibrary(raw: unknown): Library {
  const o = obj(raw);
  const papers: Record<string, SavedPaper> = {};
  for (const p of Object.values(obj(o.papers)).slice(0, LIMIT.papers)) {
    const r = readPaper(p);
    if (r) papers[r.id] = r;
  }
  const list = (v: unknown, max: number) => (Array.isArray(v) ? v.slice(0, max) : []);
  const collections = list(o.collections, LIMIT.collections).flatMap((c) => {
    const x = obj(c);
    const name = str(x.name, LIMIT.name).trim();
    if (typeof x.id !== "string" || !ID.test(x.id) || !name) return [];
    return [{ id: x.id, name, system: system(x.system), paperIds: [...new Set(list(x.paperIds, LIMIT.papers).filter(isPaperId))], updatedAt: time(x.updatedAt) }];
  });
  const passages = list(o.passages, LIMIT.passages).flatMap((p) => {
    const x = obj(p);
    const text = str(x.text, LIMIT.passage).trim();
    if (typeof x.id !== "string" || !ID.test(x.id) || !isPaperId(x.paperId) || !text || !time(x.at)) return [];
    return [{ id: x.id, paperId: x.paperId, paperTitle: str(x.paperTitle, 400), section: str(x.section, 120), text, note: str(x.note, LIMIT.note), at: time(x.at) }];
  });
  const reading = list(o.reading, LIMIT.reading).flatMap((r) => {
    const x = obj(r);
    return isPaperId(x.paperId) && time(x.at) ? [{ paperId: x.paperId, title: str(x.title, 400), at: time(x.at) }] : [];
  });
  const searches = list(o.searches, LIMIT.searches).flatMap((r) => {
    const x = obj(r);
    const params = str(x.params, 400);
    return params && time(x.at) ? [{ params, label: str(x.label, 200), at: time(x.at) }] : [];
  });
  const topics = list(o.topics, LIMIT.topics).flatMap((r) => {
    const x = obj(r);
    return typeof x.id === "string" && TOPIC_BY_ID.has(x.id) && time(x.at) ? [{ id: x.id, at: time(x.at) }] : [];
  });
  const removed: Record<string, number> = {};
  for (const [k, v] of Object.entries(obj(o.removed)).slice(0, 2000)) if (k.length <= 60 && time(v)) removed[k] = time(v);
  return { papers, collections, passages, reading, searches, topics, removed };
}

/** The copy of a paper's fields that a library keeps. */
export function savedFrom(p: Paper, now: number, topic: string | null = null, sys: SystemId | null = null): SavedPaper {
  return { id: p.id, title: p.title, authors: p.authors.slice(0, 12), journal: p.journal ?? p.book, date: p.date, doi: p.doi, kind: p.kind, sourceUrl: p.sourceUrl, system: sys, topic, note: "", savedAt: now, updatedAt: now };
}

const newest = <T extends { at: number }>(items: T[], key: (t: T) => string, max: number) => {
  const seen = new Map<string, T>();
  for (const it of [...items].sort((a, b) => b.at - a.at)) if (!seen.has(key(it))) seen.set(key(it), it);
  return [...seen.values()].slice(0, max);
};

/** Combines two copies of a library (this browser and the account): the latest change wins. */
export function mergeLibraries(a: Library, b: Library): Library {
  const removed = { ...a.removed };
  for (const [k, v] of Object.entries(b.removed)) removed[k] = Math.max(removed[k] ?? 0, v);
  const gone = (key: string, at: number) => (removed[key] ?? 0) >= at;

  const papers: Record<string, SavedPaper> = {};
  for (const p of [...Object.values(a.papers), ...Object.values(b.papers)]) {
    if (gone(`paper:${p.id}`, p.updatedAt)) continue;
    if (!papers[p.id] || papers[p.id].updatedAt < p.updatedAt) papers[p.id] = p;
  }
  const collections = new Map<string, Collection>();
  for (const c of [...a.collections, ...b.collections]) {
    if (gone(`collection:${c.id}`, c.updatedAt)) continue;
    const had = collections.get(c.id);
    if (!had || had.updatedAt < c.updatedAt) collections.set(c.id, c);
  }
  const passages = newest([...a.passages, ...b.passages], (p) => p.id, LIMIT.passages).filter((p) => !gone(`passage:${p.id}`, p.at));
  return {
    papers,
    collections: [...collections.values()].slice(0, LIMIT.collections),
    passages,
    reading: newest([...a.reading, ...b.reading], (r) => r.paperId, LIMIT.reading),
    searches: newest([...a.searches, ...b.searches], (s) => s.params, LIMIT.searches),
    topics: newest([...a.topics, ...b.topics], (t) => t.id, LIMIT.topics),
    removed,
  };
}

/** Collections and saved papers grouped by body system, for the library view. */
export function bySystem(lib: Library): { system: SystemId | null; papers: SavedPaper[] }[] {
  const groups = new Map<SystemId | null, SavedPaper[]>();
  for (const p of Object.values(lib.papers).sort((x, y) => y.savedAt - x.savedAt)) groups.set(p.system, [...(groups.get(p.system) ?? []), p]);
  return [...groups.entries()].map(([s, papers]) => ({ system: s, papers })).sort((x, y) => (x.system === null ? 1 : y.system === null ? -1 : 0));
}

export const newLibraryId = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID().slice(0, 18) : Math.random().toString(36).slice(2, 14));
