"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, LogIn, Plus, Users, X } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { Button } from "@/components/ui/Button";
import { ErrorNotice, SkeletonText, AccountsOff } from "@/components/ui/feedback";
import { getTopic, type TopicKey } from "@/data/topics";
import { TopicPicker } from "@/features/learning/ui/TopicPicker";
import { useAccount } from "@/features/progress/account";
import { AccountPanel } from "@/features/progress/ui/AccountPanel";
import { formatCode, normalizeCode } from "../model";

interface MyRoom {
  role: string;
  left_at: string | null;
  rooms: { id: string; code: string; title: string; topic: string | null; status: string; expires_at: string; created_at: string } | null;
}

const field = "h-9 w-full rounded-control border border-line-strong bg-ink-950 px-3 text-[13.5px] text-slate-100 placeholder:text-slate-600 focus:border-accent/60 focus:outline-none";
const open = (r: NonNullable<MyRoom["rooms"]>) => r.status !== "ended" && Date.parse(r.expires_at) > Date.now();

function Join() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = normalizeCode(code);
  const join = async () => {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/rooms/join", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok && body.id) router.push(`/classroom/${body.id}`);
    else setError(body.error ?? "Could not join.");
  };
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) void join();
      }}
    >
      <label htmlFor="hx-code" className="text-[12.5px] text-slate-300">
        Session code
      </label>
      <div className="flex gap-2">
        <input id="hx-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 9))} className={`${field} font-mono tracking-[0.25em]`} placeholder="K7MP-2QXA" autoComplete="off" spellCheck={false} />
        <Button type="submit" variant="primary" icon={LogIn} busy={busy} disabledReason={valid ? undefined : "Enter the 8-character code"}>
          Join
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-[12.5px] text-red-200">
          {error}
        </p>
      )}
    </form>
  );
}

function Create() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState<TopicKey | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [objectives, setObjectives] = useState<string[]>([""]);
  const [hours, setHours] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const create = async () => {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/rooms", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, topic, objectives: objectives.filter((o) => o.trim()), hours }) });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok && body.room?.id) router.push(`/classroom/${body.room.id}`);
    else setError(body.error ?? "Could not create the session.");
  };
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void create();
      }}
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="hx-title" className="text-[12.5px] text-slate-300">
          Title
        </label>
        <input id="hx-title" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} className={field} placeholder="e.g. The heart and great vessels" />
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-[12.5px] text-slate-300">Topic (optional)</span>
        <div className="flex flex-wrap items-center gap-2">
          {topic && <span className="rounded-control border border-accent/40 bg-accent-soft px-2.5 py-1 text-[12.5px] text-cyan-50">{getTopic(topic)?.title}</span>}
          <Button size="sm" onClick={() => setChoosing(!choosing)}>
            {choosing ? "Done" : topic ? "Change" : "Choose a topic"}
          </Button>
          {topic && (
            <Button size="sm" variant="ghost" icon={X} onClick={() => setTopic(null)}>
              Clear
            </Button>
          )}
        </div>
        {choosing && (
          <div className="mt-2 border-y border-line py-4">
            <TopicPicker
              label="Find a topic"
              chosen={(k) => k === topic}
              onPick={(k) => {
                setTopic(k);
                setChoosing(false);
              }}
            />
          </div>
        )}
      </div>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-[12.5px] text-slate-300">Objectives (up to 5)</legend>
        {objectives.map((o, i) => (
          <input
            key={i}
            value={o}
            maxLength={140}
            aria-label={`Objective ${i + 1}`}
            onChange={(e) => setObjectives(objectives.map((x, j) => (j === i ? e.target.value : x)))}
            className={field}
            placeholder={i === 0 ? "e.g. Name the four chambers" : "Another objective"}
          />
        ))}
        {objectives.length < 5 && (
          <Button size="sm" variant="ghost" icon={Plus} className="self-start" onClick={() => setObjectives([...objectives, ""])}>
            Add objective
          </Button>
        )}
      </fieldset>
      <label className="flex items-center gap-3 text-[12.5px] text-slate-300">
        Open for
        <select value={hours} onChange={(e) => setHours(Number(e.target.value))} className="h-8 rounded-control border border-line-strong bg-ink-950 px-2 text-slate-100">
          {[1, 2, 3, 4, 8].map((h) => (
            <option key={h} value={h}>
              {h} hour{h > 1 ? "s" : ""}
            </option>
          ))}
        </select>
      </label>
      {error && (
        <p role="alert" className="text-[12.5px] text-red-200">
          {error}
        </p>
      )}
      <Button type="submit" variant="primary" busy={busy} disabledReason={title.trim().length >= 3 ? undefined : "Give the session a title"} className="self-start">
        Create session
      </Button>
    </form>
  );
}

export function Lobby() {
  const status = useAccount((s) => s.status);
  const profile = useAccount((s) => s.profile);
  const loaded = useAccount((s) => s.profileLoaded);
  const [rooms, setRooms] = useState<MyRoom[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const res = await fetch("/api/rooms", { cache: "no-store" });
    const body = await res.json().catch(() => ({}));
    if (res.ok) setRooms(body.rooms ?? []);
    else setError(body.error ?? "Your sessions could not be loaded.");
  }, []);
  useEffect(() => {
    if (status === "signed-in" && profile) void load();
  }, [status, profile, load]);

  const ready = status === "signed-in" && loaded && profile;
  const list = (rooms ?? []).filter((r) => r.rooms);
  const active = list.filter((r) => open(r.rooms!));
  const past = list.filter((r) => !open(r.rooms!));

  return (
    <div className="flex h-screen flex-col bg-ink-950">
      <TopNav />
      <main className="thin-scroll flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-[1040px] flex-col gap-10 px-4 py-10 sm:px-6">
          <header>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-cyan-200/60">Classroom</p>
            <h1 className="mt-1 font-display text-[32px] leading-tight text-medical">Learn anatomy together</h1>
            <p className="mt-2 max-w-[640px] text-[13.5px] leading-relaxed text-slate-400">
              One person presents the 3D body; everyone sees the same structures, layers and highlights, answers live checks and asks questions. Classmates see your display name and symbol only, never your learning record.
            </p>
          </header>

          {status === "unavailable" ? (
            <AccountsOff icon={Users} title="Classrooms need accounts" why="A classroom is shared between people, so everyone signs in." />
          ) : status === "loading" || (status === "signed-in" && !loaded) ? (
            <SkeletonText rows={4} />
          ) : !ready ? (
            <div className="max-w-[420px] rounded-card border border-line bg-ink-900/40 p-4">
              <p className="mb-3 text-[13.5px] text-slate-200">{status === "signed-out" ? "Sign in to create or join a session." : "Choose the name classmates will see."}</p>
              <AccountPanel />
            </div>
          ) : (
            <>
              <div className="grid gap-10 md:grid-cols-[1fr_1.3fr]">
                <section aria-labelledby="hx-join" className="border-t border-line pt-6">
                  <h2 id="hx-join" className="mb-4 font-display text-[20px] text-medical">
                    Join a session
                  </h2>
                  <Join />
                </section>
                <section aria-labelledby="hx-create" className="border-t border-line pt-6">
                  <h2 id="hx-create" className="mb-4 font-display text-[20px] text-medical">
                    Start a session
                  </h2>
                  <Create />
                </section>
              </div>
              <section aria-labelledby="hx-mine" className="border-t border-line pt-6">
                <h2 id="hx-mine" className="mb-4 font-display text-[20px] text-medical">
                  Your sessions
                </h2>
                {error ? (
                  <ErrorNotice what={error} fix="Check your connection and try again." onRetry={() => void load()} />
                ) : rooms === null ? (
                  <SkeletonText rows={2} />
                ) : list.length === 0 ? (
                  <p className="text-[13px] text-slate-500">No sessions yet. Join one with a code from your teacher or a classmate, or start your own.</p>
                ) : (
                  <ul>
                    {[...active, ...past].map(({ rooms: r, role }) => (
                      <li key={r!.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3 last:border-b-0">
                        <div>
                          <p className="text-[14px] text-slate-100">{r!.title}</p>
                          <p className="text-[12px] text-slate-500">
                            {open(r!) ? `${r!.status === "paused" ? "Paused" : "Open"} · code ${formatCode(r!.code)} · until ${new Date(r!.expires_at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}` : `Ended · ${new Date(r!.created_at).toLocaleDateString()}`} · you were {role}
                          </p>
                        </div>
                        <Link href={`/classroom/${r!.id}`} className="inline-flex items-center gap-1 text-[13px] text-cyan-200 hover:underline">
                          {open(r!) ? "Open" : "Recap"} <ArrowRight size={13} aria-hidden />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
