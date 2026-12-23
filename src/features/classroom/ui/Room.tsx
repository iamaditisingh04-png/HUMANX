"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeft, Check as CheckIcon, Copy, Crosshair, Eye, Hand, LogOut, MicOff, Presentation, Send, Square, Trash2, UserMinus, Wifi, WifiOff } from "lucide-react";
import { BODY_NAME } from "@/components/anatomy/BodySwitch";
import { TopNav } from "@/components/layout/TopNav";
import { AVAILABLE_VARIANTS } from "@/lib/modelConfig";
import { Button } from "@/components/ui/Button";
import { confirmAction } from "@/components/ui/confirm";
import { ErrorNotice, SkeletonText } from "@/components/ui/feedback";
import { Pills } from "@/components/ui/Pills";
import { toast } from "@/components/ui/toast";
import { ORGANS } from "@/data/organs";
import { getTopic } from "@/data/topics";
import { BANK } from "@/features/challenge-arena/bank/all";
import { AvatarMark } from "@/features/progress/ui/AccountPanel";
import { AVATARS, type Avatar } from "@/features/progress/account";
import { TOURS, type TourId } from "@/features/tour-guide/tourSteps";
import { useAnatomyStore } from "@/lib/store";
import { checkOptions, checkQuestion, formatCode, tourStepPatch, type Annotation, type CheckResult, type Role, withBody } from "../model";
import { act, canControl, changeView, closeRoom, isFollowing, openRoom, resync, useRoom, type Check, type Member } from "../roomStore";
import { bringEveryone, useSceneSync } from "../useSceneSync";
import { BLOCK_LABEL, blockHref, blockTitle, questionText } from "@/features/courses/model";
import { Recap } from "./Recap";

const AnatomyCanvas = dynamic(() => import("@/components/anatomy/AnatomyCanvas"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center font-mono text-[10.5px] uppercase tracking-[0.16em] text-slate-500">Initialising viewport</div>,
});

const field = "h-9 w-full rounded-control border border-line-strong bg-ink-950 px-3 text-[13px] text-slate-100 placeholder:text-slate-600 focus:border-accent/60 focus:outline-none";
const avatarOf = (a: string): Avatar => (AVATARS.includes(a as Avatar) ? (a as Avatar) : "pulse");
const ROLE_LABEL: Record<Role, string> = { host: "Host", presenter: "Presenter", participant: "Participant" };
const nameOf = (members: Member[], id: string) => members.find((m) => m.user_id === id)?.display_name ?? "Someone who left";
const secondsLeft = (c: Check) => Math.max(0, Math.round((Date.parse(c.closes_at) - Date.now()) / 1000));
const isOpen = (c: Check) => !c.closed_at && Date.parse(c.closes_at) > Date.now();

function useTick(ms: number) {
  const [, set] = useState(0);
  useEffect(() => {
    const t = setInterval(() => set((n) => n + 1), ms);
    return () => clearInterval(t);
  }, [ms]);
}

async function run(body: Record<string, unknown>, done?: string) {
  const r = await act(body);
  if (!r.ok) toast(r.error ?? "That didn't work.", { tone: "error" });
  else if (done) toast(done);
  return r;
}

// ---------------------------------------------------------------- session tab

function MemberRow({ m, online, iAmHost, me }: { m: Member; online: boolean; iAmHost: boolean; me: string }) {
  const self = m.user_id === me;
  return (
    <li className="flex items-center gap-2.5 border-b border-line py-2 last:border-b-0">
      <span className="relative">
        <AvatarMark avatar={avatarOf(m.avatar)} size={28} />
        <span aria-label={online ? "Connected" : "Not connected"} className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-ink-950 ${online ? "bg-emerald-400" : "bg-slate-600"}`} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] text-slate-100">
          {m.display_name}
          {self && <span className="text-slate-500"> (you)</span>}
        </p>
        <p className="text-[11.5px] text-slate-500">
          {ROLE_LABEL[m.role]}
          {m.muted && " · muted"}
          {m.left_at && " · left"}
        </p>
      </div>
      {iAmHost && !self && !m.left_at && (
        <div className="flex gap-1">
          {m.role !== "presenter" ? (
            <button type="button" title="Make presenter" aria-label={`Make ${m.display_name} the presenter`} onClick={() => void run({ type: "role", user: m.user_id, role: "presenter" }, `${m.display_name} is presenting`)} className="grid h-7 w-7 place-items-center rounded-control text-slate-400 hover:bg-white/[0.06] hover:text-slate-100">
              <Presentation size={13} />
            </button>
          ) : (
            <button type="button" title="Take control back" aria-label={`Stop ${m.display_name} presenting`} onClick={() => void run({ type: "role", user: m.user_id, role: "participant" })} className="grid h-7 w-7 place-items-center rounded-control text-cyan-200 hover:bg-white/[0.06]">
              <Presentation size={13} />
            </button>
          )}
          <button type="button" title={m.muted ? "Unmute" : "Mute"} aria-label={`${m.muted ? "Unmute" : "Mute"} ${m.display_name}`} onClick={() => void run({ type: "moderate", user: m.user_id, action: m.muted ? "unmute" : "mute" })} className={`grid h-7 w-7 place-items-center rounded-control hover:bg-white/[0.06] ${m.muted ? "text-amber-200" : "text-slate-400"}`}>
            <MicOff size={13} />
          </button>
          <button
            type="button"
            title="Remove from session"
            aria-label={`Remove ${m.display_name}`}
            onClick={async () => {
              if (await confirmAction({ title: `Remove ${m.display_name}?`, body: "They leave the session and cannot rejoin it with the code.", confirm: "Remove" })) void run({ type: "moderate", user: m.user_id, action: "remove" });
            }}
            className="grid h-7 w-7 place-items-center rounded-control text-slate-400 hover:bg-white/[0.06] hover:text-red-200"
          >
            <UserMinus size={13} />
          </button>
        </div>
      )}
    </li>
  );
}

/** Sessions started from a course: the lesson's structures and Arena questions, one click each. */
function LessonControls() {
  const link = useRoom((s) => s.lesson);
  const state = useRoom((s) => s.state)!;
  const open = useRoom((s) => s.checks.some(isOpen));
  if (!link) return null;
  const { lesson } = link;
  return (
    <div className="border-t border-line pt-3">
      <p className="mb-1.5 text-[12px] text-slate-400">
        Lesson · {lesson.title || "Untitled lesson"}
      </p>
      <ol className="flex flex-col gap-2">
        {lesson.blocks.map((b, i) => (
          <li key={b.id} className="rounded-control border border-line px-2.5 py-2">
            <p className="text-[11px] uppercase tracking-[0.12em] text-slate-500">
              {i + 1} · {BLOCK_LABEL[b.type]}
            </p>
            <p className="text-[12.5px] text-slate-200">{blockTitle(b)}</p>
            {b.type === "explorer" && (
              <Button
                size="sm"
                className="mt-1.5"
                onClick={async () => {
                  const ids = [...new Set([b.structure, ...b.highlight])].slice(0, 12);
                  const err = await changeView(withBody({ activity: { type: "explore" }, selected: b.structure, highlight: ids, hidden: [], isolated: null, layer: b.layer, focus: { ids, seq: (state.focus?.seq ?? 0) + 1 }, presenting: true }, ids, state.variant, b.variant ?? undefined));
                  if (err) toast(err, { tone: "error" });
                }}
              >
                Show to everyone
              </Button>
            )}
            {b.type === "check" && (
              <div className="mt-1.5 flex flex-col gap-1.5">
                {b.questions.map((q) =>
                  q.source === "arena" ? (
                    <button key={q.id} type="button" disabled={open} onClick={() => void run({ type: "openCheck", question: q.arena, seconds: 60 })} className="rounded-control border border-line px-2 py-1.5 text-left text-[12px] text-slate-200 hover:border-accent/50 disabled:opacity-50">
                      Launch: {questionText(q)}
                    </button>
                  ) : (
                    <p key={q.id} className="text-[11.5px] text-slate-500">
                      “{q.q}” was written for the course and can be answered there, not as a live check.
                    </p>
                  ),
                )}
                {open && <p className="text-[11.5px] text-slate-500">Close the open check first.</p>}
              </div>
            )}
            {(b.type === "living" || b.type === "dissection" || b.type === "pathology") && blockHref(b) && (
              <a href={blockHref(b)!} target="_blank" rel="noopener" className="mt-1 inline-block text-[12px] text-cyan-200 hover:underline">
                Open on your screen to demonstrate ↗
              </a>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

function PresenterControls() {
  const state = useRoom((s) => s.state)!;
  const selected = useAnatomyStore((s) => s.selectedId);
  const activity = state.activity;
  const [tour, setTour] = useState<TourId>("cardiovascular");
  const go = async (id: TourId, step: number) => {
    const p = tourStepPatch(id, step, (state.focus?.seq ?? 0) + 1);
    if (p) {
      const err = await changeView(withBody({ ...p, presenting: true }, p.highlight ?? [], state.variant, TOURS[id].variant));
      if (err) toast(err, { tone: "error" });
    }
  };
  const t = activity.type === "tour" ? TOURS[activity.tourId] : null;
  return (
    <div className="flex flex-col gap-3 rounded-control border border-accent/20 bg-accent-soft/30 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12.5px] text-slate-200">{state.presenting ? "Presenting: everyone follows your view." : "Not presenting: everyone explores freely."}</p>
        <Button size="sm" variant={state.presenting ? "secondary" : "primary"} icon={Presentation} onClick={() => void changeView({ presenting: !state.presenting })}>
          {state.presenting ? "Stop presenting" : "Present"}
        </Button>
      </div>
      <Button size="sm" icon={Crosshair} disabledReason={selected ? undefined : "Select a structure in the model first"} onClick={async () => {
        const err = await bringEveryone(selected ? [selected] : []);
        if (err) toast(err, { tone: "error" });
      }}>
        Bring everyone to {selected ? ORGANS[selected]?.name : "the selection"}
      </Button>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12px] text-slate-400">Body everyone sees</p>
        <Pills
          label="Body everyone sees"
          value={state.variant}
          onChange={async (variant) => {
            const err = await changeView({ variant, selected: null, highlight: [], hidden: [], isolated: null });
            if (err) toast(err, { tone: "error" });
          }}
          items={AVAILABLE_VARIANTS.map((v) => ({ key: v, label: BODY_NAME[v] }))}
        />
      </div>
      <LessonControls />
      <div className="border-t border-line pt-3">
        <p className="mb-1.5 text-[12px] text-slate-400">Guided activity</p>
        {t && activity.type === "tour" ? (
          <div className="flex flex-col gap-2">
            <p className="text-[12.5px] text-slate-200">
              {t.title} · step {activity.step + 1} of {t.steps.length}: {t.steps[activity.step].title}
            </p>
            <div className="flex flex-wrap gap-1.5">
              <Button size="sm" disabledReason={activity.step === 0 ? "First step" : undefined} onClick={() => void go(activity.tourId, activity.step - 1)}>
                Previous
              </Button>
              <Button size="sm" variant="primary" disabledReason={activity.step + 1 >= t.steps.length ? "Last step" : undefined} onClick={() => void go(activity.tourId, activity.step + 1)}>
                Next step
              </Button>
              <Button size="sm" variant="ghost" onClick={() => void changeView({ activity: { type: "explore" }, highlight: [] })}>
                End tour
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex gap-1.5">
            <select value={tour} onChange={(e) => setTour(e.target.value as TourId)} aria-label="Tour" className="h-8 min-w-0 flex-1 rounded-control border border-line-strong bg-ink-950 px-2 text-[12.5px] text-slate-100">
              {Object.values(TOURS).map((x) => (
                <option key={x.id} value={x.id}>
                  {x.title}
                </option>
              ))}
            </select>
            <Button size="sm" onClick={() => void go(tour, 0)}>
              Start
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function SessionTab() {
  const room = useRoom((s) => s.room)!;
  const me = useRoom((s) => s.me)!;
  const members = useRoom((s) => s.members);
  const online = useRoom((s) => s.online);
  const control = useRoom(canControl);
  const topic = getTopic(room.topic);
  const link = useRoom((s) => s.lesson);
  const present = members.filter((m) => !m.left_at);
  return (
    <div className="flex flex-col gap-5">
      {control && <PresenterControls />}
      {link && (
        <p className="text-[12.5px] text-slate-400">
          From the course{" "}
          <Link href={`/courses/${link.courseId}`} className="text-cyan-200 hover:underline">
            {link.courseTitle}
          </Link>
        </p>
      )}
      {topic && <p className="text-[12.5px] text-slate-400">Topic: <span className="text-slate-200">{topic.title}</span></p>}
      {room.objectives.length > 0 && (
        <div>
          <p className="mb-1 text-[12px] text-slate-400">Objectives</p>
          <ul className="list-disc pl-5 text-[13px] leading-relaxed text-slate-200">
            {room.objectives.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
        </div>
      )}
      <div>
        <p className="mb-1 text-[12px] text-slate-400">
          People · {present.filter((m) => online.includes(m.user_id)).length} connected of {present.length}
        </p>
        <ul>
          {members.map((m) => (
            <MemberRow key={m.user_id} m={m} online={online.includes(m.user_id)} iAmHost={me.role === "host"} me={me.userId} />
          ))}
        </ul>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- chat and questions

function MessageList({ kind }: { kind: "chat" | "question" }) {
  const chat = useRoom((s) => s.chat);
  const members = useRoom((s) => s.members);
  const me = useRoom((s) => s.me)!;
  const control = useRoom(canControl);
  const list = chat.filter((m) => m.kind === kind);
  const shown = kind === "question" ? [...list.filter((m) => !m.answered), ...list.filter((m) => m.answered)] : list;
  if (!shown.length) return <p className="text-[12.5px] text-slate-500">{kind === "chat" ? "No messages yet." : "No questions yet. Ask one below; the presenter sees the queue."}</p>;
  return (
    <ol className="flex flex-col gap-2">
      {shown.map((m) => (
        <li key={m.id} className={`group rounded-control border px-3 py-2 ${m.answered ? "border-line opacity-60" : "border-line bg-ink-900/40"}`}>
          <p className="text-[11.5px] text-slate-500">
            {nameOf(members, m.user_id)} · {new Date(m.at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
            {m.answered && " · answered"}
          </p>
          <p className="whitespace-pre-wrap break-words text-[13px] text-slate-100">{m.body}</p>
          <div className="mt-1 flex gap-2">
            {kind === "question" && control && !m.answered && (
              <button type="button" className="inline-flex items-center gap-1 text-[11.5px] text-cyan-200 hover:underline" onClick={() => void run({ type: "moderateMessage", message: m.id, action: "answered" })}>
                <CheckIcon size={11} /> Mark answered
              </button>
            )}
            {me.role === "host" && (
              <button type="button" className="inline-flex items-center gap-1 text-[11.5px] text-slate-500 hover:text-red-200" onClick={() => void run({ type: "moderateMessage", message: m.id, action: "hide" })}>
                <Trash2 size={11} /> Remove
              </button>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

function Composer({ kind }: { kind: "chat" | "question" }) {
  const me = useRoom((s) => s.me)!;
  const status = useRoom((s) => s.room?.status);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    const r = await run({ type: "message", kind, body: text });
    setBusy(false);
    if (r.ok) setText("");
  };
  const reason = me.muted ? "The host has muted you" : status === "ended" ? "The session has ended" : !text.trim() ? "Write something first" : undefined;
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!reason) void send();
      }}
    >
      <input value={text} maxLength={500} onChange={(e) => setText(e.target.value)} aria-label={kind === "chat" ? "Message" : "Your question"} placeholder={me.muted ? "You are muted" : kind === "chat" ? "Message the session" : "Ask the presenter"} disabled={me.muted} className={field} />
      <Button type="submit" icon={kind === "chat" ? Send : Hand} busy={busy} disabledReason={reason}>
        {kind === "chat" ? "Send" : "Ask"}
      </Button>
    </form>
  );
}

// ---------------------------------------------------------------- live checks

function useCheckStatus(check: Check | null) {
  const [status, setStatus] = useState<{ open: boolean; answered?: number; result?: CheckResult | null } | null>(null);
  const roomId = useRoom((s) => s.id);
  const closed = check ? !isOpen(check) : false;
  useEffect(() => {
    if (!check || !roomId) return;
    let alive = true;
    const load = async () => {
      const res = await fetch(`/api/rooms/${roomId}/checks/${check.id}`, { cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (alive && res.ok && body) setStatus(body);
    };
    void load();
    // While open: the count of answers, every few seconds. Once closed: the result, once.
    const t = closed ? null : setInterval(load, 4000);
    return () => {
      alive = false;
      if (t) clearInterval(t);
    };
  }, [check, roomId, closed]);
  return status;
}

function Results({ result }: { result: CheckResult }) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-[12.5px] text-slate-300">
        {result.right} of {result.answered} right
      </p>
      {result.options.map((o) => (
        <div key={o.label} className="text-[12.5px]">
          <div className="flex justify-between gap-3">
            <span className={o.correct ? "text-emerald-200" : "text-slate-300"}>
              {o.correct && "✓ "}
              {o.label}
            </span>
            <span className="tabular-nums text-slate-400">{o.n}</span>
          </div>
          <div className="mt-0.5 h-1 rounded-full bg-white/[0.06]">
            <div className={`h-full rounded-full ${o.correct ? "bg-emerald-400/70" : "bg-slate-500/60"}`} style={{ width: `${result.answered ? (o.n / result.answered) * 100 : 0}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function ChecksTab() {
  useTick(1000);
  const room = useRoom((s) => s.room)!;
  const checks = useRoom((s) => s.checks);
  const control = useRoom(canControl);
  const selected = useAnatomyStore((s) => s.selectedId);
  const current = checks.find(isOpen) ?? null;
  const last = checks.find((c) => !isOpen(c)) ?? null;
  const status = useCheckStatus(current ?? last);
  const [seconds, setSeconds] = useState(60);

  // Questions about the room's topic or the selected structure, multiple-choice or true/false only.
  const candidates = useMemo(() => {
    const topic = getTopic(room.topic);
    const base = selected?.replace(/_(left|right)$/, "");
    return BANK.filter((q) => checkQuestion(q.id) && ((base && q.topic === `organ:${base}`) || (topic && (q.topic === topic.key || (topic.kind === "system" && q.system === topic.system))))).slice(0, 12);
  }, [room.topic, selected]);

  return (
    <div className="flex flex-col gap-5">
      {current ? (
        <div className="rounded-control border border-accent/30 p-3">
          <p className="text-[11.5px] uppercase tracking-[0.14em] text-cyan-200/70">Live · {secondsLeft(current)} s left</p>
          <p className="mt-1 text-[13.5px] text-slate-100">{checkQuestion(current.question_id)?.q}</p>
          <p className="mt-2 text-[12.5px] text-slate-400">{status?.answered ?? 0} answered so far. Results appear when it closes.</p>
          {control && (
            <Button size="sm" icon={Square} className="mt-2" onClick={() => void run({ type: "closeCheck", check: current.id })}>
              Close now
            </Button>
          )}
        </div>
      ) : last && status?.result ? (
        <div>
          <p className="mb-1 text-[12px] text-slate-400">Last check</p>
          <p className="mb-2 text-[13.5px] text-slate-100">{checkQuestion(last.question_id)?.q}</p>
          <Results result={status.result} />
          <p className="mt-2 text-[12px] leading-relaxed text-slate-400">{checkQuestion(last.question_id)?.explain}</p>
        </div>
      ) : (
        <p className="text-[12.5px] text-slate-500">No checks yet.</p>
      )}

      {control && !current && (
        <div className="border-t border-line pt-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-[12px] text-slate-400">Start a check {selected ? `on ${ORGANS[selected]?.name ?? "the selection"}` : room.topic ? "on the topic" : ""}</p>
            <select value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} aria-label="Time to answer" className="h-7 rounded-control border border-line-strong bg-ink-950 px-1.5 text-[12px] text-slate-100">
              {[30, 60, 120].map((s) => (
                <option key={s} value={s}>
                  {s} s
                </option>
              ))}
            </select>
          </div>
          {candidates.length === 0 ? (
            <p className="text-[12.5px] text-slate-500">Select a structure in the model (or give the session a topic) to see questions from the Arena bank.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {candidates.map((q) => (
                <li key={q.id}>
                  <button type="button" onClick={() => void run({ type: "openCheck", question: q.id, seconds })} className="w-full rounded-control border border-line px-3 py-2 text-left text-[12.5px] text-slate-200 hover:border-accent/50">
                    {q.q}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/** The open check, over the 3D view, for everyone who has not answered. */
function LiveCheckCard() {
  useTick(1000);
  const checks = useRoom((s) => s.checks);
  const mine = useRoom((s) => s.myAnswers);
  const current = checks.find(isOpen);
  const [sending, setSending] = useState<string | null>(null);
  const [hidden, setHidden] = useState<string | null>(null);
  if (!current || hidden === current.id) return null;
  const q = checkQuestion(current.question_id);
  if (!q) return null;
  const answered = mine[current.id];
  return (
    <div className="pointer-events-auto absolute bottom-6 left-1/2 w-[min(460px,calc(100%-32px))] -translate-x-1/2 rounded-card border border-accent/30 bg-ink-950/95 p-4 shadow-2xl backdrop-blur">
      <div className="flex items-center justify-between">
        <p className="text-[11.5px] uppercase tracking-[0.14em] text-cyan-200/70">Live check · {secondsLeft(current)} s</p>
        <button type="button" className="text-[11.5px] text-slate-500 hover:text-slate-200" onClick={() => setHidden(current.id)}>
          Hide
        </button>
      </div>
      <p className="mt-1.5 text-[14px] text-slate-100">{q.q}</p>
      {answered ? (
        <p className="mt-3 text-[12.5px] text-slate-400">You answered “{answered}”. Results are shown when the check closes.</p>
      ) : (
        <div className="mt-3 flex flex-col gap-1.5">
          {checkOptions(q.id).map((o) => (
            <button
              key={o}
              type="button"
              disabled={!!sending}
              onClick={async () => {
                setSending(o);
                const r = await run({ type: "answer", check: current.id, given: o });
                setSending(null);
                if (r.ok) useRoom.setState((s) => ({ myAnswers: { ...s.myAnswers, [current.id]: o } }));
              }}
              className="rounded-control border border-line px-3 py-2 text-left text-[13px] text-slate-200 hover:border-accent/50 disabled:opacity-50"
            >
              {o}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- annotations

function NotesTab() {
  const state = useRoom((s) => s.state)!;
  const control = useRoom(canControl);
  const me = useRoom((s) => s.me)!;
  const members = useRoom((s) => s.members);
  const selected = useAnatomyStore((s) => s.selectedId);
  const [text, setText] = useState("");
  const add = async () => {
    if (!selected) return;
    const note: Annotation = { id: crypto.randomUUID().slice(0, 18), structure: selected, text: text.trim(), by: nameOf(members, me.userId), at: Date.now() };
    const err = await changeView({ annotations: [...state.annotations, note] });
    if (err) toast(err, { tone: "error" });
    else setText("");
  };
  return (
    <div className="flex flex-col gap-4">
      {control && (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (selected && text.trim()) void add();
          }}
        >
          <p className="text-[12px] text-slate-400">Pin a note to {selected ? ORGANS[selected]?.name : "a structure (select one in the model)"}</p>
          <div className="flex gap-2">
            <input value={text} maxLength={140} onChange={(e) => setText(e.target.value)} className={field} placeholder="e.g. The apex points down and to the left" aria-label="Note" />
            <Button type="submit" disabledReason={!selected ? "Select a structure" : !text.trim() ? "Write the note" : state.annotations.length >= 20 ? "Up to 20 notes" : undefined}>
              Pin
            </Button>
          </div>
        </form>
      )}
      {state.annotations.length === 0 ? (
        <p className="text-[12.5px] text-slate-500">No notes pinned to structures yet.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {state.annotations.map((a) => (
            <li key={a.id} className="flex items-start justify-between gap-2 rounded-control border border-line px-3 py-2">
              <button
                type="button"
                className="min-w-0 text-left"
                onClick={() => {
                  const s = useAnatomyStore.getState();
                  if (!s.loadedIds.includes(a.structure)) return;
                  s.select(a.structure);
                  s.sendCamera({ type: "frame", organIds: [a.structure], direction: [0.2, 0.08, 1], zoom: 1.1 });
                }}
              >
                <p className="text-[11.5px] text-cyan-200/80">{ORGANS[a.structure]?.name}</p>
                <p className="text-[13px] text-slate-100">{a.text}</p>
                <p className="text-[11px] text-slate-600">{a.by}</p>
              </button>
              {control && (
                <button type="button" aria-label="Remove note" className="text-slate-500 hover:text-red-200" onClick={() => void changeView({ annotations: state.annotations.filter((x) => x.id !== a.id) })}>
                  <Trash2 size={13} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- room

type Tab = "session" | "chat" | "questions" | "checks" | "notes";

function Viewport() {
  const following = useRoom(isFollowing);
  const presenting = useRoom((s) => !!s.state?.presenting);
  const role = useRoom((s) => s.me?.role);
  const state = useRoom((s) => s.state)!;
  const members = useRoom((s) => s.members);
  const presenter = members.find((m) => m.role === "presenter" && !m.left_at) ?? members.find((m) => m.role === "host" && !m.left_at);
  const selected = useAnatomyStore((s) => s.selectedId);
  const notes = state.annotations.filter((a) => a.structure === selected);
  const step = state.activity.type === "tour" ? TOURS[state.activity.tourId].steps[state.activity.step] : null;
  return (
    <main className="relative min-w-0 flex-1 bg-ink-950" aria-label="Shared 3D anatomy view">
      <AnatomyCanvas />
      <div className="pointer-events-none absolute inset-0">
        {presenting && role === "participant" && (
          <div className="pointer-events-auto absolute left-1/2 top-3 flex -translate-x-1/2 items-center gap-3 rounded-full border border-line bg-ink-950/90 px-4 py-1.5 text-[12.5px] text-slate-200 backdrop-blur">
            <Eye size={13} className="text-cyan-200" />
            {following ? `Following ${presenter?.display_name ?? "the presenter"}` : "Looking around on your own"}
            <button type="button" className="text-cyan-200 hover:underline" onClick={() => useRoom.setState({ following: !following })}>
              {following ? "Look around" : "Follow again"}
            </button>
          </div>
        )}
        {step && (
          <div className="absolute left-4 top-14 max-w-[320px] rounded-card border border-line bg-ink-950/90 p-3 backdrop-blur">
            <p className="text-[11px] uppercase tracking-[0.14em] text-cyan-200/70">{step.chapter}</p>
            <p className="mt-0.5 text-[14px] text-slate-100">{step.title}</p>
            {step.beginner && <p className="mt-1 text-[12.5px] leading-relaxed text-slate-300">{step.beginner}</p>}
          </div>
        )}
        {notes.length > 0 && (
          <div className="absolute right-4 top-14 flex max-w-[280px] flex-col gap-1.5">
            {notes.map((n) => (
              <p key={n.id} className="rounded-control border border-accent/25 bg-ink-950/90 px-3 py-2 text-[12.5px] text-slate-100 backdrop-blur">
                {n.text}
              </p>
            ))}
          </div>
        )}
        <LiveCheckCard />
      </div>
    </main>
  );
}

function Header() {
  useTick(30_000);
  const room = useRoom((s) => s.room)!;
  const me = useRoom((s) => s.me)!;
  const connection = useRoom((s) => s.connection);
  const left = Math.max(0, Math.round((Date.parse(room.expires_at) - Date.now()) / 60_000));
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-2.5">
      <div className="flex min-w-0 items-center gap-3">
        <Link href="/classroom" aria-label="All sessions" className="text-slate-500 hover:text-slate-200">
          <ArrowLeft size={16} />
        </Link>
        <h1 className="truncate font-display text-[17px] text-medical">{room.title}</h1>
        <button
          type="button"
          title="Copy the invite code"
          onClick={() => void navigator.clipboard?.writeText(formatCode(room.code)).then(() => toast("Code copied"))}
          className="inline-flex items-center gap-1.5 rounded-control border border-line px-2 py-1 font-mono text-[12px] tracking-[0.2em] text-slate-200 hover:border-accent/50"
        >
          {formatCode(room.code)} <Copy size={11} />
        </button>
        <span className="hidden text-[12px] text-slate-500 sm:inline">
          {room.status === "paused" ? "Paused: the host left. It continues when they return." : `${left} min left`} · you are {ROLE_LABEL[me.role].toLowerCase()}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <span className={`inline-flex items-center gap-1 text-[11.5px] ${connection === "live" ? "text-emerald-200/80" : "text-amber-200"}`}>
          {connection === "live" ? <Wifi size={12} /> : <WifiOff size={12} />}
          {connection === "live" ? "Live" : connection === "connecting" ? "Connecting" : "Reconnecting"}
        </span>
        {me.role === "host" && (
          <Button
            size="sm"
            variant="ghost"
            onClick={async () => {
              if (await confirmAction({ title: "End the session for everyone?", body: "Nobody can change the view, chat or answer checks after this. The recap stays available to members for 30 days.", confirm: "End session" })) void run({ type: "end" });
            }}
          >
            End
          </Button>
        )}
        <Button
          size="sm"
          icon={LogOut}
          onClick={async () => {
            const body = me.role === "host" ? "The presenter becomes host. Without one, the session pauses until you rejoin with the code." : "You can rejoin with the code while the session is open.";
            if (await confirmAction({ title: "Leave the session?", body, confirm: "Leave", tone: "go" })) {
              const r = await run({ type: "leave" });
              if (r.ok) window.location.href = "/classroom";
            }
          }}
        >
          Leave
        </Button>
      </div>
    </div>
  );
}

export function Room({ id }: { id: string }) {
  const status = useRoom((s) => s.status);
  const error = useRoom((s) => s.error);
  const room = useRoom((s) => s.room);
  const me = useRoom((s) => s.me);
  const [tab, setTab] = useState<Tab>("session");
  const unanswered = useRoom((s) => s.chat.filter((m) => m.kind === "question" && !m.answered).length);
  useSceneSync();

  useEffect(() => {
    void openRoom(id);
    return () => {
      closeRoom();
      const a = useAnatomyStore.getState();
      a.setHighlight([]);
      a.resetVisibility();
      a.select(null);
    };
  }, [id]);

  const ended = room && (room.status === "ended" || Date.parse(room.expires_at) <= Date.now());

  return (
    <div className="flex h-screen flex-col bg-ink-950">
      <TopNav />
      {status === "loading" || status === "idle" ? (
        <div className="p-8">
          <SkeletonText rows={4} />
        </div>
      ) : status === "error" || !room || !me ? (
        <div className="mx-auto max-w-[520px] p-8">
          <ErrorNotice what={error ?? "The session could not be opened."} fix="Check the code and that you are signed in with the account that joined." onRetry={resync}>
            <Link href="/classroom" className="mt-2 inline-block text-[12.5px] text-cyan-200 hover:underline">
              Back to sessions
            </Link>
          </ErrorNotice>
        </div>
      ) : ended || me.left ? (
        <Recap id={id} title={room.title} />
      ) : (
        <>
          <Header />
          <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
            <Viewport />
            <aside aria-label="Session" className="flex max-h-[50vh] w-full shrink-0 flex-col border-t border-line lg:max-h-none lg:w-[360px] lg:border-l lg:border-t-0">
              <div className="border-b border-line px-3 py-2">
                <Pills
                  kind="tabs"
                  label="Session sections"
                  panelId="hx-room-panel"
                  value={tab}
                  onChange={setTab}
                  items={[
                    { key: "session", label: "Session" },
                    { key: "chat", label: "Chat" },
                    { key: "questions", label: unanswered ? `Questions ${unanswered}` : "Questions" },
                    { key: "checks", label: "Checks" },
                    { key: "notes", label: "Notes" },
                  ]}
                />
              </div>
              <div id="hx-room-panel" role="tabpanel" className="thin-scroll min-h-0 flex-1 overflow-y-auto p-4">
                {tab === "session" && <SessionTab />}
                {tab === "chat" && <MessageList kind="chat" />}
                {tab === "questions" && <MessageList kind="question" />}
                {tab === "checks" && <ChecksTab />}
                {tab === "notes" && <NotesTab />}
              </div>
              {(tab === "chat" || tab === "questions") && (
                <div className="border-t border-line p-3">
                  <Composer kind={tab === "chat" ? "chat" : "question"} />
                </div>
              )}
            </aside>
          </div>
        </>
      )}
    </div>
  );
}

