"use client";

import { create } from "zustand";
import type { SourceLink, TutorContext } from "./types";
import { answerText, parseAnswer } from "./answerFormat";
import { mergeActions } from "./actions";
import { demoAnswer } from "./demoTutor";
import { useProgress } from "@/features/progress/recorder";
import { learningBrief, progressAnswer, STUDY_INTENT } from "@/features/progress/tutorContext";
import { followUp } from "./followUp";
import { activeConversation, message, useTutorStore, type TutorMessage } from "./tutorStore";
import { suggestActions, understand } from "./understand";

export type Backend = { status: "checking" } | { status: "live" } | { status: "demo"; reason: string };
export const useBackend = create<{ backend: Backend }>(() => ({ backend: { status: "checking" } }));

let checking: Promise<Backend> | null = null;
/** Asks the server once whether a key is configured. */
export function checkBackend(): Promise<Backend> {
  checking ??= fetch("/api/tutor")
    .then((r) => r.json() as Promise<{ live: boolean; reason?: string }>)
    .then((b): Backend => (b.live ? { status: "live" } : { status: "demo", reason: b.reason ?? "No AI key is configured." }))
    .catch((): Backend => {
      checking = null; // offline now; ask again next time
      return { status: "demo", reason: "The AI service could not be reached." };
    })
    .then((backend) => {
      useBackend.setState({ backend });
      return backend;
    });
  return checking;
}

const running = new Map<string, AbortController>();
export const stopAnswer = (id: string) => running.get(id)?.abort();

type Event = { type: "sources"; sources: SourceLink[] } | { type: "text"; text: string } | { type: "done"; cut?: boolean } | { type: "error"; error: string; retry: boolean };

class TutorError extends Error {
  constructor(
    text: string,
    readonly canRetry: boolean,
  ) {
    super(text);
  }
}

async function* events(res: Response): AsyncGenerator<Event> {
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let rest = "";
  for (;;) {
    const { value, done } = await reader.read();
    rest += value ?? "";
    const lines = rest.split("\n");
    rest = lines.pop() ?? "";
    for (const l of lines) if (l.trim()) yield JSON.parse(l) as Event;
    if (done) return;
  }
}

/** Nothing arriving for this long means the connection is dead. */
const SILENCE_MS = 60_000;

async function live(id: string, question: string, ctx: TutorContext, history: Turn[]) {
  const { update } = useTutorStore.getState();
  const abort = new AbortController();
  running.set(id, abort);
  let quiet: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;
  const alive = () => {
    clearTimeout(quiet);
    quiet = setTimeout(() => {
      timedOut = true;
      abort.abort();
    }, SILENCE_MS);
  };
  let text = "";
  let sources: SourceLink[] = [];
  const u = understand(question, ctx);
  const read = () => ({ ...parseAnswer(text, sources), topic: u.topic ?? undefined });
  try {
    alive();
    const res = await fetch("/api/tutor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question, context: ctx, history, learning: learningBrief(useProgress.getState().events) }), signal: abort.signal });
    if (!res.ok || !res.body) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new TutorError(body?.error ?? "The AI tutor is not available.", res.status === 429 || res.status >= 502);
    }
    let finished = false;
    for await (const e of events(res)) {
      alive();
      if (e.type === "sources") sources = e.sources;
      else if (e.type === "text") {
        text += e.text;
        update(id, { status: "writing", answer: read() });
      } else if (e.type === "error") throw new TutorError(e.error, e.retry);
      else {
        finished = true;
        const answer = read();
        if (e.cut) answer.uncertain.push("This answer was cut short because it reached the length limit.");
        // The model's suggestions first, then the ones HUMANX works out from the question.
        answer.actions = answer.safetyNote ? undefined : mergeActions(answer.actions ?? [], suggestActions(u, ctx));
        update(id, { status: "done", answer });
      }
    }
    if (!finished) throw new TutorError("The connection closed before the answer was finished.", true);
  } catch (err) {
    if (abort.signal.aborted && !timedOut) {
      update(id, { status: "stopped", answer: text ? read() : undefined, canRetry: true });
      return;
    }
    const known = err instanceof TutorError;
    update(id, {
      status: "failed",
      // A half-finished answer may be misleading, so it is not left on screen as if it were complete.
      answer: undefined,
      error: timedOut ? "The AI tutor stopped responding." : known ? err.message : "The AI tutor could not be reached.",
      canRetry: known ? err.canRetry : true,
    });
  } finally {
    clearTimeout(quiet);
    running.delete(id);
  }
}

type Turn = { role: "user" | "assistant"; text: string };
const history = (messages: TutorMessage[]): Turn[] =>
  messages.slice(-6).flatMap((m): Turn[] => (m.role === "user" ? [{ role: "user", text: m.text ?? "" }] : m.answer && m.status === "done" ? [{ role: "assistant", text: answerText(m.answer, { sources: false }) }] : []));

/** The view a question is answered with: the current one, or the last answer's subject for a follow-up. */
export function contextFor(question: string, view: TutorContext): TutorContext {
  const before = activeConversation(useTutorStore.getState())?.messages ?? [];
  return followUp(question, view, [...before].reverse().find((m) => m.role === "tutor" && m.answer));
}

/** Asks a question in the open conversation. Resolves with the finished message. */
export async function ask(question: string, view: TutorContext): Promise<TutorMessage | null> {
  const q = question.trim().slice(0, 500);
  if (!q) return null;
  const store = useTutorStore.getState();
  const before = activeConversation(store)?.messages ?? [];
  if (before.some((m) => running.has(m.id))) return null; // one answer at a time
  const ctx = contextFor(q, view);
  const backend = await checkBackend();
  if (backend.status !== "live") {
    // "What should I study next?" is answered from the student's own record, by HUMANX's rules.
    const answer = STUDY_INTENT.test(q) ? progressAnswer(useProgress.getState().events) : demoAnswer(q, ctx);
    const reply = message({ role: "tutor", mode: "demo", status: "done", context: view, answer });
    useTutorStore.getState().push([message({ role: "user", text: q, context: view }), reply]);
    return reply;
  }
  const reply = message({ role: "tutor", mode: "live", status: "thinking", context: view });
  useTutorStore.getState().push([message({ role: "user", text: q, context: view }), reply]);
  await live(reply.id, q, ctx, history(before));
  return find(reply.id);
}

const find = (id: string) => useTutorStore.getState().conversations.flatMap((c) => c.messages).find((m) => m.id === id) ?? null;

/** Asks the same question again, with the same view, in place of the failed answer. */
export async function retry(id: string) {
  const c = useTutorStore.getState().conversations.find((x) => x.messages.some((m) => m.id === id));
  const at = c?.messages.findIndex((m) => m.id === id) ?? -1;
  const q = c?.messages[at - 1];
  if (!c || !q?.text || !q.context || running.has(id)) return;
  useTutorStore.getState().update(id, { status: "thinking", error: undefined, answer: undefined, mode: "live" });
  const before = c.messages.slice(0, at - 1);
  await live(id, q.text, followUp(q.text, q.context, [...before].reverse().find((m) => m.role === "tutor" && m.answer)), history(before));
}

/** Shows HUMANX's own content for a question the AI could not answer. Labelled as demo, never as AI. */
export function answerFromContent(id: string) {
  const c = useTutorStore.getState().conversations.find((x) => x.messages.some((m) => m.id === id));
  const at = c?.messages.findIndex((m) => m.id === id) ?? -1;
  const q = c?.messages[at - 1];
  if (q?.text && q.context) useTutorStore.getState().update(id, { status: "done", mode: "demo", error: undefined, answer: demoAnswer(q.text, q.context) });
}
