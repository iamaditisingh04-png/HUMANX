"use client";

import { useCallback, useEffect, useRef } from "react";
import { checkBackend, stopAnswer, useBackend } from "../ask";
import { suggestions } from "../demoTutor";
import { activeConversation, useTutorStore } from "../tutorStore";
import type { TutorContext } from "../types";
import { useTutor } from "../useTutor";
import { contextLabel, contextPrompt } from "../useTutorContext";
import { Composer } from "./Composer";
import { IntelligenceMark } from "./IntelligenceMark";
import { Message } from "./Message";

/** Messages and the question box. Used by the side panel and by the Intelligence page. */
export function Conversation({ view, wide }: { view: TutorContext; wide?: boolean }) {
  const conversation = useTutorStore(activeConversation);
  const backend = useBackend((s) => s.backend);
  const list = useRef<HTMLDivElement>(null);
  const { act, submit } = useTutor(view);
  const messages = conversation?.messages ?? [];
  const last = messages.at(-1);
  const busy = last?.status === "thinking" || last?.status === "writing";
  const about = contextLabel(view);

  useEffect(() => void checkBackend(), []);

  // A question queued by a course block is sent once, as if the student had typed it.
  const queued = useTutorStore((s) => s.queued);
  useEffect(() => {
    if (!queued || busy) return;
    useTutorStore.setState({ queued: null });
    void submit(queued);
  }, [queued, busy, submit]);

  // A new question moves to the top, so the answer is read from its beginning while it arrives.
  const seen = useRef(0);
  useEffect(() => {
    const el = list.current;
    const before = seen.current;
    seen.current = messages.length;
    if (!el || messages.length <= before) return;
    const questions = el.querySelectorAll<HTMLElement>("[data-question]");
    const q = questions[questions.length - 1];
    if (q) el.scrollTo({ top: el.scrollTop + q.getBoundingClientRect().top - el.getBoundingClientRect().top - 16, behavior: before ? "smooth" : "auto" });
  }, [conversation?.id, messages.length]);

  const onAct = useCallback((a: Parameters<typeof act>[0], id: string) => void act(a, id), [act]);
  const column = wide ? "mx-auto w-full max-w-[760px]" : "";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={list} role="log" aria-live="off" aria-label="Conversation" tabIndex={0} className="thin-scroll min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-5">
        <div className={`flex flex-col gap-7 ${column}`}>
          {messages.length === 0 ? (
            <div className={wide ? "pt-[5vh]" : ""}>
              <IntelligenceMark size={wide ? 44 : 32} />
              <h2 className={`mt-4 font-display leading-tight text-medical ${wide ? "text-[30px]" : "text-[20px]"}`}>{about ? `You are viewing ${about}` : "What would you like to understand?"}</h2>
              <p className="measure mt-2 text-[13.5px] leading-relaxed text-slate-400">
                {about ? "In your questions, “this” means what you are viewing. You can also name any other structure." : "Ask how a structure works, how a disease changes it, or how two systems depend on each other. I can also show it in the 3D body."}
              </p>
              <ul className={`mt-5 grid gap-2 ${wide ? "sm:grid-cols-2" : ""}`}>
                {suggestions(view).map((s) => (
                  <li key={s}>
                    <button
                      type="button"
                      onClick={() => void submit(s)}
                      className="min-h-11 w-full rounded-control border border-line px-3.5 py-2 text-left text-[13px] leading-snug text-slate-300 transition-colors hover:border-violet/60 hover:text-slate-50"
                    >
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            messages.map((m) => <Message key={m.id} m={m} onAct={onAct} />)
          )}
        </div>
      </div>
      <p role="status" className="sr-only">
        {last?.role === "tutor" && (busy ? "The tutor is answering." : last.status === "done" ? `Answer ready: ${last.answer?.title ?? ""}` : "")}
      </p>
      <div className="border-t border-line px-4 pb-3 pt-3 sm:px-5">
        <div className={column}>
          <Composer label={contextPrompt(view)} busy={busy} onAsk={(q) => void submit(q)} onStop={() => last && stopAnswer(last.id)} />
          <p className="mt-2 text-[12px] leading-snug text-slate-500">
            {backend.status === "demo" ? "Demo mode: answers come from HUMANX content, not AI. " : backend.status === "live" ? "AI can make mistakes. " : ""}For learning only, not for diagnosis or medical advice.
          </p>
        </div>
      </div>
    </div>
  );
}
