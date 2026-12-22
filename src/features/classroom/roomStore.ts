"use client";

import { create } from "zustand";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { browserSupabase } from "@/lib/supabase/browser";
import type { Lesson } from "@/features/courses/model";
import { newer, readState, type Role, type RoomState, type StatePatch } from "./model";

/**
 * One open classroom session in this browser. The server is the authority: this store shows the
 * latest state it was told about, sends requests, and resynchronises in full after reconnecting.
 */
export interface Member {
  user_id: string;
  display_name: string;
  avatar: string;
  role: Role;
  muted: boolean;
  joined_at: string;
  left_at: string | null;
}
export interface Message {
  id: number;
  user_id: string;
  kind: "chat" | "question";
  body: string;
  at: string;
  answered: boolean;
}
export interface Check {
  id: string;
  question_id: string;
  opened_at: string;
  closes_at: string;
  closed_at: string | null;
}
export interface RoomInfo {
  id: string;
  code: string;
  title: string;
  topic: string | null;
  objectives: string[];
  status: "active" | "paused" | "ended";
  expires_at: string;
  created_at: string;
  host_id: string | null;
}

type Connection = "connecting" | "live" | "reconnecting" | "offline";

interface RoomStore {
  id: string | null;
  status: "idle" | "loading" | "ready" | "error";
  error: string | null;
  room: RoomInfo | null;
  me: { userId: string; role: Role; muted: boolean; left: boolean } | null;
  members: Member[];
  version: number;
  state: RoomState | null;
  chat: Message[];
  checks: Check[];
  myAnswers: Record<string, string>;
  online: string[];
  connection: Connection;
  /** The course lesson this session was started from, if any (published version). */
  lesson: { courseId: string; courseTitle: string; lesson: Lesson } | null;
  /** Participants follow the presenter while presenting, unless they choose to look around. */
  following: boolean;
}

const INITIAL: Omit<RoomStore, "following"> = { id: null, status: "idle", error: null, room: null, me: null, members: [], version: -1, state: null, chat: [], checks: [], myAnswers: {}, online: [], connection: "connecting", lesson: null };
export const useRoom = create<RoomStore>(() => ({ ...INITIAL, following: true }));

let channel: RealtimeChannel | null = null;
let resyncTimer: ReturnType<typeof setInterval> | null = null;
let wasLive = false;

async function snapshot(id: string) {
  const res = await fetch(`/api/rooms/${id}`, { cache: "no-store" });
  const body = await res.json().catch(() => ({}));
  if (useRoom.getState().id !== id) return; // left meanwhile
  if (!res.ok) {
    useRoom.setState({ status: "error", error: body.error ?? "The session could not be loaded." });
    return;
  }
  useRoom.setState({
    status: "ready",
    error: null,
    room: body.room,
    me: body.me,
    members: body.members,
    chat: body.chat,
    checks: body.checks,
    myAnswers: body.myAnswers ?? {},
    lesson: body.lesson ?? null,
    // A full resync always takes the server's state: it is the authority.
    version: body.state.version,
    state: readState(body.state.state),
  });
}

export const resync = () => {
  const id = useRoom.getState().id;
  if (id) void snapshot(id);
};

function applyStateRow(row: { version?: number; state?: unknown }) {
  if (typeof row.version !== "number") return;
  const s = useRoom.getState();
  if (!newer({ version: s.version }, { version: row.version })) return; // duplicate or out of order
  useRoom.setState({ version: row.version, state: readState(row.state) });
}

export async function openRoom(id: string) {
  closeRoom();
  useRoom.setState({ ...INITIAL, id, status: "loading", following: true });
  await snapshot(id);
  const sb = browserSupabase();
  const me = useRoom.getState().me;
  if (!sb || !me || useRoom.getState().id !== id) return;
  const filter = `room_id=eq.${id}`;
  channel = sb
    .channel(`room:${id}`, { config: { presence: { key: me.userId } } })
    .on("postgres_changes", { event: "*", schema: "public", table: "room_state", filter }, (p) => applyStateRow(p.new as { version?: number; state?: unknown }))
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "room_chat", filter }, (p) => {
      const m = p.new as Message & { hidden?: boolean };
      if (m.hidden) return;
      useRoom.setState((s) => (s.chat.some((x) => x.id === m.id) ? s : { chat: [...s.chat, m].slice(-200) }));
    })
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "room_chat", filter }, (p) => {
      const m = p.new as Message & { hidden?: boolean };
      useRoom.setState((s) => ({ chat: m.hidden ? s.chat.filter((x) => x.id !== m.id) : s.chat.map((x) => (x.id === m.id ? { ...x, answered: m.answered } : x)) }));
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "room_checks", filter }, (p) => {
      const c = p.new as Check;
      if (!c?.id) return;
      useRoom.setState((s) => ({ checks: [c, ...s.checks.filter((x) => x.id !== c.id)].sort((a, b) => Date.parse(b.opened_at) - Date.parse(a.opened_at)) }));
    })
    // Membership and room changes are rarer and affect permissions: reload everything.
    .on("postgres_changes", { event: "*", schema: "public", table: "room_members", filter }, () => resync())
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "rooms", filter: `id=eq.${id}` }, () => resync())
    .on("presence", { event: "sync" }, () => {
      useRoom.setState({ online: channel ? Object.keys(channel.presenceState()) : [] });
    })
    .subscribe((status) => {
      if (status === "SUBSCRIBED") {
        useRoom.setState({ connection: "live" });
        void channel?.track({ at: Date.now() });
        // Anything missed while disconnected is fetched in full.
        if (wasLive) resync();
        wasLive = true;
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        useRoom.setState({ connection: "reconnecting" });
      } else if (status === "CLOSED") {
        useRoom.setState({ connection: useRoom.getState().id ? "reconnecting" : "offline" });
      }
    });
  // A slow safety net: hidden messages and timers that Realtime may not report.
  resyncTimer = setInterval(resync, 45_000);
  window.addEventListener("online", resync);
}

export function closeRoom() {
  if (channel) void browserSupabase()?.removeChannel(channel);
  channel = null;
  if (resyncTimer) clearInterval(resyncTimer);
  resyncTimer = null;
  wasLive = false;
  if (typeof window !== "undefined") window.removeEventListener("online", resync);
  useRoom.setState({ ...INITIAL });
}

/** Sends one request. Refusals come back as a message for the student. */
export async function act(body: Record<string, unknown>): Promise<{ ok: boolean; error?: string; data?: Record<string, unknown> }> {
  const id = useRoom.getState().id;
  if (!id) return { ok: false, error: "No session is open." };
  try {
    const res = await fetch(`/api/rooms/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (res.status === 409 || data.stale) resync();
    return res.ok ? { ok: true, data } : { ok: false, error: data.error ?? "That didn't work." };
  } catch {
    return { ok: false, error: "You're offline. Try again when you reconnect." };
  }
}

/** A change to the shared view (presenter or host). Applied locally once the server accepts it. */
export async function changeView(patch: StatePatch): Promise<string | null> {
  const s = useRoom.getState();
  if (!s.state) return "No session is open.";
  const r = await act({ type: "state", version: s.version, patch });
  if (!r.ok) return r.error ?? null;
  const version = Number(r.data?.version);
  if (Number.isInteger(version)) applyStateRow({ version, state: { ...useRoom.getState().state, ...patch } });
  return null;
}

/** True when this member's view is driven by the presenter right now. */
export const isFollowing = (s: Pick<RoomStore, "state" | "me" | "following">) => !!s.state?.presenting && s.me?.role === "participant" && s.following;
export const canControl = (s: Pick<RoomStore, "me" | "room">) => (s.me?.role === "host" || s.me?.role === "presenter") && s.room?.status === "active";
