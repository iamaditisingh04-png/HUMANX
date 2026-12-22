"use client";

import { memo, useState } from "react";
import { motion } from "framer-motion";
import { BookmarkPlus, Check, Copy, FlaskConical, Pause, Play, RotateCw, Sparkles, Square, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ErrorNotice } from "@/components/ui/feedback";
import { toast } from "@/components/ui/toast";
import { getTopic } from "@/data/topics";
import { LIMITS, useLearningStore } from "@/features/learning/learningStore";
import { ease } from "@/lib/motion";
import { actionLabel, type TutorAction } from "../actions";
import { answerText } from "../answerFormat";
import { answerFromContent, retry } from "../ask";
import { clearTutorHighlight } from "../tutorHighlight";
import { useTutorStore, type TutorMessage } from "../tutorStore";
import { contextLabel } from "../useTutorContext";
import { canSpeak, pauseSpeaking, resumeSpeaking, speak, stopSpeaking, useVoice } from "../voice";
import { Answer } from "./Answer";
import { IntelligenceMark } from "./IntelligenceMark";

function Tools({ m }: { m: TutorMessage }) {
  const [copied, setCopied] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const saved = useLearningStore((s) => !!savedId && s.notes.some((n) => n.id === savedId));
  const speaking = useVoice((s) => (s.speaking?.id === m.id ? s.speaking : null));
  const answer = m.answer!;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(answerText(answer));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast("The browser blocked copying. Select the text and copy it instead.", { tone: "error" });
    }
  };
  const save = () => {
    const topic = getTopic(answer.topic);
    const note = useLearningStore.getState().addNote({
      title: answer.title || "Explanation",
      body: answerText({ ...answer, title: "" }, { sources: false }),
      system: topic?.system ?? null,
      topic: topic?.key ?? null,
      origin: m.mode === "live" ? "ai" : "demo",
      sources: answer.sources,
    });
    if (!note) return toast(`Your notebook is full (${LIMITS.notes} notes). Delete some to save more.`, { tone: "error" });
    setSavedId(note.id);
    toast("Saved to your notes", { action: { label: "Undo", run: () => useLearningStore.getState().deleteNote(note.id) } });
  };
  return (
    <div className="-ml-2.5 flex flex-wrap items-center">
      <Button size="sm" variant="ghost" icon={copied ? Check : Copy} onClick={() => void copy()}>
        {copied ? "Copied" : "Copy"}
      </Button>
      {!answer.safetyNote && (
        <Button size="sm" variant="ghost" icon={saved ? Check : BookmarkPlus} onClick={save} disabled={saved}>
          {saved ? "Saved" : "Save to notes"}
        </Button>
      )}
      {canSpeak() &&
        (speaking ? (
          <>
            <Button size="sm" variant="ghost" icon={speaking.paused ? Play : Pause} onClick={speaking.paused ? resumeSpeaking : pauseSpeaking}>
              {speaking.paused ? "Resume" : "Pause"}
            </Button>
            <Button size="sm" variant="ghost" icon={Square} onClick={stopSpeaking}>
              Stop
            </Button>
          </>
        ) : (
          <Button size="sm" variant="ghost" icon={Volume2} onClick={() => speak(m.id, answerText(answer, { sources: false }))}>
            Read aloud
          </Button>
        ))}
    </div>
  );
}

export const Message = memo(function Message({ m, onAct }: { m: TutorMessage; onAct: (a: TutorAction, id: string) => void }) {
  if (m.role === "user") {
    const about = m.context && contextLabel(m.context);
    return (
      <motion.div data-question initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: ease.out }} className="ml-10 flex flex-col items-end gap-1 self-end">
        <p className="whitespace-pre-wrap rounded-card rounded-br-xs bg-violet-soft px-3.5 py-2.5 text-[13.5px] leading-relaxed text-slate-50 [overflow-wrap:anywhere]">{m.text}</p>
        {about && <p className="text-[11.5px] text-slate-500">While viewing: {about}</p>}
      </motion.div>
    );
  }
  const live = m.mode === "live";
  const waiting = m.status === "thinking" || m.status === "writing";
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: ease.out }} aria-busy={waiting} className="flex flex-col gap-3">
      <p className={`flex items-center gap-2 text-[12px] ${live ? "text-violet-bright" : "text-amber-200"}`}>
        {waiting ? <IntelligenceMark state="thinking" size={18} /> : live ? <Sparkles size={13} aria-hidden /> : <FlaskConical size={13} aria-hidden />}
        {m.status === "thinking" ? "Thinking" : m.status === "writing" ? "Writing" : live ? "Written by AI. Check important facts in the sources." : "Demo answer from HUMANX content, not AI"}
      </p>
      {m.status === "thinking" && (
        <div aria-hidden className="flex flex-col gap-2">
          <div className="hx-skeleton h-3 w-2/5 rounded-xs" />
          <div className="hx-skeleton h-2.5 w-full rounded-xs" />
          <div className="hx-skeleton h-2.5 w-4/5 rounded-xs" />
        </div>
      )}
      {m.answer && <Answer answer={m.answer} />}
      {m.status === "stopped" && (
        <div className="flex flex-wrap items-center gap-3 text-[12.5px] text-slate-400">
          {m.answer ? "This answer was stopped, so it is incomplete." : "Stopped before an answer was written."}
          <Button size="sm" icon={RotateCw} onClick={() => void retry(m.id)}>
            Ask again
          </Button>
        </div>
      )}
      {m.status === "failed" && (
        <ErrorNotice
          what={m.error ?? "The AI tutor could not answer."}
          fix={m.canRetry ? "Your question is still here. Try again, or read what HUMANX has written about it." : "You can read what HUMANX has written about it instead."}
          onRetry={m.canRetry ? () => void retry(m.id) : undefined}
        >
          <Button size="sm" variant="ghost" onClick={() => answerFromContent(m.id)}>
            Show HUMANX content
          </Button>
        </ErrorNotice>
      )}
      {m.status === "done" && m.answer && (
        <>
          {!!m.answer.actions?.length && (
            <div className="flex flex-col items-start gap-1.5">
              {m.answer.actions.map((a) => (
                <button
                  key={JSON.stringify(a)}
                  type="button"
                  onClick={() => onAct(a, m.id)}
                  className="min-h-9 rounded-control border border-line-strong px-3 py-1.5 text-left text-[12.5px] text-slate-200 transition-colors hover:border-accent/60 hover:text-slate-50"
                >
                  {actionLabel(a)}
                </button>
              ))}
            </div>
          )}
          {m.outcome && (
            <div role="status" className={`flex flex-wrap items-center gap-2 text-[12.5px] ${m.outcome.ok ? "text-emerald-200" : "text-amber-200"}`}>
              {m.outcome.text}
              {m.outcome.highlight && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    clearTutorHighlight();
                    useTutorStore.getState().update(m.id, { outcome: undefined });
                  }}
                >
                  Clear highlight
                </Button>
              )}
            </div>
          )}
          <Tools m={m} />
        </>
      )}
    </motion.div>
  );
});
