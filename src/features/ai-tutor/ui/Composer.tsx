"use client";

import { useId, useState } from "react";
import { ArrowUp, Mic, Square, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { agreeToVoice, cancelListening, dismissProblem, listen, MIC_HELP, stopListening, useVoice } from "../voice";
import { IntelligenceMark } from "./IntelligenceMark";

const MAX = 500;

/** The question box: type or speak. Spoken words land in the box so they can be checked before asking. */
export function Composer({ label, busy, onAsk, onStop }: { label: string; busy: boolean; onAsk: (q: string) => void; onStop: () => void }) {
  const id = useId();
  const [text, setText] = useState("");
  const [explain, setExplain] = useState(false);
  const mic = useVoice((s) => s.mic);
  const heard = useVoice((s) => s.heard);
  const problem = useVoice((s) => s.problem);
  const agreed = useVoice((s) => s.agreed);
  const on = mic !== "off";

  const start = () => {
    setExplain(false);
    void listen((words) => {
      setText((t) => `${t} ${words}`.trim().slice(0, MAX));
      requestAnimationFrame(() => document.getElementById(id)?.focus());
    });
  };
  const send = () => {
    if (busy || !text.trim()) return;
    onAsk(text);
    setText("");
  };

  return (
    <div className="flex flex-col gap-2">
      {explain && (
        <div role="region" aria-label="Before you use the microphone" className="rounded-control border border-line-strong bg-ink-850 p-3 text-[13px] leading-relaxed text-slate-300">
          <p className="font-medium text-slate-100">Before you use the microphone</p>
          <p className="mt-1">
            Your browser turns your speech into text. Some browsers, including Chrome, send the audio to their own speech service to do this. HUMANX never receives or stores the audio. The microphone closes when you stop speaking, and you can read the text
            before you ask.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="ai"
              icon={Mic}
              onClick={() => {
                agreeToVoice();
                start();
              }}
            >
              Use the microphone
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setExplain(false)}>
              Keep typing
            </Button>
          </div>
        </div>
      )}
      {problem && (
        <div role="alert" className="flex items-start gap-2 rounded-control border border-warning/30 bg-warning-surface px-3 py-2.5 text-[12.5px] leading-relaxed text-amber-100">
          <p className="flex-1">
            <b className="font-medium">{MIC_HELP[problem].what}</b> {MIC_HELP[problem].fix}
          </p>
          <button type="button" onClick={dismissProblem} aria-label="Dismiss microphone message" className="grid h-7 w-7 shrink-0 place-items-center rounded-xs text-slate-400 hover:text-slate-100">
            <X size={14} />
          </button>
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <label htmlFor={id} className="mb-1.5 block text-[12.5px] font-medium text-slate-300">
          {label}
        </label>
        <div className="rounded-card border border-line-strong bg-ink-950 transition-colors focus-within:border-violet/70">
          {on ? (
            <div className="flex min-h-[64px] items-start gap-3 px-3.5 py-3">
              <IntelligenceMark state="listening" size={22} />
              <p role="status" className="text-[13.5px] leading-relaxed text-slate-200">
                <span className="text-accent">{mic === "starting" ? "Waiting for the microphone…" : mic === "listening" ? "Listening" : "Finishing…"}</span> {heard}
              </p>
            </div>
          ) : (
            <textarea
              id={id}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send();
                }
              }}
              rows={2}
              maxLength={MAX}
              placeholder="e.g. How does this affect blood flow?"
              className="thin-scroll block min-h-[64px] w-full resize-none bg-transparent px-3.5 py-3 text-[13.5px] leading-relaxed text-slate-100 placeholder:text-slate-600 focus:outline-none"
            />
          )}
          <div className="flex items-center justify-between gap-2 px-2 pb-2">
            {on ? (
              <span className="flex gap-1">
                <Button size="sm" variant="ai" icon={Square} onClick={stopListening} disabled={mic !== "listening"}>
                  Done speaking
                </Button>
                <Button size="sm" variant="ghost" onClick={cancelListening}>
                  Cancel
                </Button>
              </span>
            ) : (
              <Button size="sm" variant="ghost" icon={Mic} onClick={() => (agreed ? start() : setExplain(true))}>
                Speak
              </Button>
            )}
            <span className="flex items-center gap-2.5">
              {text.length > MAX - 80 && <span className="text-[12px] tabular-nums text-slate-400">{MAX - text.length} left</span>}
              {busy ? (
                <Button size="sm" icon={Square} onClick={onStop}>
                  Stop
                </Button>
              ) : (
                <Button size="sm" variant="ai" type="submit" iconEnd={ArrowUp} disabled={on || !text.trim()}>
                  Ask
                </Button>
              )}
            </span>
          </div>
        </div>
      </form>
    </div>
  );
}
