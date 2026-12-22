"use client";

import { create } from "zustand";
import { validateEvent, type EventInput, type LearningEvent } from "./events";

/**
 * The browser side of progress. Every world calls `track()`; events are kept on this device (so
 * HUMANX works signed out) and, when a student is signed in, sent to their account in batches.
 *
 * Each stored event remembers whose it is: `owner` is the account id, or null for "this device,
 * signed out". Signing out removes that account's copy from the device, so a shared computer does
 * not show one student's history to the next.
 */
interface Stored {
  e: LearningEvent;
  owner: string | null;
  synced: boolean;
}

const KEY = "humanx-events";
const MAX_LOCAL = 4000;
const FLUSH_MS = 4000;

function read(): Stored[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    const now = Date.now();
    return raw.flatMap((s): Stored[] => {
      const e = validateEvent(s?.e, now);
      return "error" in e ? [] : [{ e, owner: typeof s.owner === "string" ? s.owner : null, synced: s.synced === true }];
    });
  } catch {
    return [];
  }
}
function write(list: Stored[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX_LOCAL)));
  } catch {
    // Storage blocked or full: progress still counts for this visit.
  }
}

export type SyncState = "local" | "syncing" | "synced" | "offline" | "error";

interface ProgressState {
  ready: boolean;
  /** Signed-in account id, or null. */
  owner: string | null;
  /** The events that belong to whoever is using HUMANX now, oldest first. */
  events: LearningEvent[];
  /** Signed in: events recorded on this device while signed out, not yet added to the account. */
  unclaimed: number;
  sync: SyncState;
  syncError: string | null;
}

export const useProgress = create<ProgressState>(() => ({ ready: false, owner: null, events: [], unclaimed: 0, sync: "local", syncError: null }));

let local: Stored[] = [];
let remote: LearningEvent[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

function publish() {
  const owner = useProgress.getState().owner;
  const mine = local.filter((s) => s.owner === owner).map((s) => s.e);
  const byId = new Map<string, LearningEvent>();
  for (const e of owner ? [...remote, ...mine] : mine) byId.set(e.id, e);
  useProgress.setState({
    ready: true,
    events: [...byId.values()].sort((a, b) => a.at - b.at),
    unclaimed: owner ? local.filter((s) => s.owner === null).length : 0,
  });
}

let started = false;
/** Reads this device's events once, and again when another HUMANX tab records something. */
export function startProgress() {
  if (started || typeof window === "undefined") return;
  started = true;
  local = read();
  publish();
  window.addEventListener("storage", (ev) => {
    if (ev.key !== KEY) return;
    local = read();
    publish();
  });
  window.addEventListener("online", () => void flush());
}

const uuid = () => crypto.randomUUID();

/** Explorations count once per topic per day: dwelling on the same organ all afternoon is one look. */
/** Looks and reading activity count once per thing per day; answers and knowledge checks always count. */
const ONCE_A_DAY: readonly LearningEvent["kind"][] = ["explored", "paper_opened", "abstract_reviewed", "research_notes_created", "paper_comparison_completed"];
export function isDuplicate(e: LearningEvent, events: readonly LearningEvent[]): boolean {
  if (!ONCE_A_DAY.includes(e.kind)) return false;
  const day = new Date(e.at).toDateString();
  return events.some((x) => x.kind === e.kind && x.ref === e.ref && new Date(x.at).toDateString() === day);
}
const duplicateLook = (e: LearningEvent) => isDuplicate(e, useProgress.getState().events);

/** Records one thing the student did. Unknown references are dropped (and logged in development). */
export function track(input: Omit<EventInput, "id" | "at"> & { at?: number }): LearningEvent | null {
  if (typeof window === "undefined") return null;
  startProgress();
  const e = validateEvent({ ...input, id: uuid(), at: input.at ?? Date.now() }, Date.now());
  if ("error" in e) {
    if (process.env.NODE_ENV !== "production") console.warn("[progress] not recorded:", e.error, input);
    return null;
  }
  if (duplicateLook(e)) return null;
  const owner = useProgress.getState().owner;
  local = [...local, { e, owner, synced: false }];
  write(local);
  publish();
  if (owner) schedule();
  return e;
}

/** Adds older activity once (from the stores HUMANX kept before accounts existed). */
export function importHistory(events: LearningEvent[]) {
  const known = new Set(local.map((s) => s.e.id));
  const fresh = events.filter((e) => !known.has(e.id));
  if (!fresh.length) return;
  local = [...fresh.map((e) => ({ e, owner: null, synced: false })), ...local].sort((a, b) => a.e.at - b.e.at);
  write(local);
  publish();
}

function schedule() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    void flush();
  }, FLUSH_MS);
}

let flushing = false;
/** Sends the signed-in student's unsent events. Refused events are dropped; network failures retry later. */
export async function flush(): Promise<void> {
  const owner = useProgress.getState().owner;
  if (!owner || flushing) return;
  const batch = local.filter((s) => s.owner === owner && !s.synced).slice(0, 100);
  if (!batch.length) return;
  flushing = true;
  useProgress.setState({ sync: "syncing" });
  try {
    const res = await fetch("/api/progress/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ events: batch.map((s) => s.e) }) });
    const body = (await res.json().catch(() => ({}))) as { saved?: string[]; refused?: { id: string }[]; error?: string };
    if (!res.ok) {
      useProgress.setState({ sync: res.status >= 500 || res.status === 429 ? "offline" : "error", syncError: body.error ?? "Your progress could not be saved." });
      return;
    }
    const saved = new Set(body.saved ?? []);
    const refused = new Set((body.refused ?? []).map((r) => r.id));
    for (const s of local) if (saved.has(s.e.id)) remote.push(s.e);
    local = local.map((s) => (saved.has(s.e.id) ? { ...s, synced: true } : s)).filter((s) => !refused.has(s.e.id));
    write(local);
    publish();
    useProgress.setState({ sync: "synced", syncError: null });
    if (local.some((s) => s.owner === owner && !s.synced)) schedule();
  } catch {
    useProgress.setState({ sync: "offline", syncError: "You're offline. Progress is kept on this device and sent when you reconnect." });
  } finally {
    flushing = false;
  }
}

/** Signed in: load the account's events and start sending new ones. */
export async function attachAccount(uid: string): Promise<void> {
  startProgress();
  if (useProgress.getState().owner !== uid) remote = [];
  useProgress.setState({ owner: uid, sync: "syncing" });
  publish();
  try {
    const res = await fetch("/api/progress/events", { cache: "no-store" });
    const body = (await res.json().catch(() => ({}))) as { events?: LearningEvent[]; error?: string };
    if (!res.ok) throw new Error(body.error ?? "Your progress could not be loaded.");
    const now = Date.now();
    remote = (body.events ?? []).flatMap((e) => {
      const v = validateEvent(e, now);
      return "error" in v ? [] : [v];
    });
    useProgress.setState({ sync: "synced", syncError: null });
  } catch (err) {
    useProgress.setState({ sync: "offline", syncError: err instanceof Error ? err.message : "Your progress could not be loaded." });
  }
  publish();
  void flush();
}

/** Signed out: forget this account's copy on the device. Signed-out activity stays. */
export function detachAccount() {
  const owner = useProgress.getState().owner;
  local = local.filter((s) => s.owner === null || s.owner !== owner);
  remote = [];
  write(local);
  useProgress.setState({ owner: null, sync: "local", syncError: null });
  publish();
}

/** Signed in: add the activity recorded on this device while signed out to the account. */
export function claimDeviceHistory() {
  const owner = useProgress.getState().owner;
  if (!owner) return;
  local = local.map((s) => (s.owner === null ? { ...s, owner, synced: false } : s));
  write(local);
  publish();
  void flush();
}

/** Removes this device's signed-out history (the account's history is deleted from the account page). */
export function clearDeviceHistory() {
  local = local.filter((s) => s.owner !== null);
  write(local);
  publish();
}

/** After the account is deleted. */
export function forgetAccount(uid: string) {
  local = local.filter((s) => s.owner !== uid);
  remote = [];
  write(local);
  useProgress.setState({ owner: null, sync: "local" });
  publish();
}
