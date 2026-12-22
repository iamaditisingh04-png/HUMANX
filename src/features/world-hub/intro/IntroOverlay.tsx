"use client";

import { useEffect, useRef } from "react";
import { SkipForward, Volume2, VolumeX } from "lucide-react";
import { useAnatomyStore } from "@/lib/store";
import { startIntroAudio, type IntroAudio } from "./introAudio";
import { introClock, SKIP_SECONDS, useIntroStore } from "./introStore";
import { introAt, LINE, TAGLINE, textAt, TITLE, totalFor } from "./timeline";

/** Longest wait for the model before the words play on their own. */
const MODEL_WAIT = 15;

/**
 * The opening's words and controls, and its clock: one frame loop that advances playback
 * (paused while the model loads or the tab is hidden), writes the text styles directly, and
 * stops when the sequence ends or is skipped.
 */
export function IntroOverlay() {
  const phase = useIntroStore((s) => s.phase);
  const mode = useIntroStore((s) => s.mode);
  const sound = useIntroStore((s) => s.sound);
  const status = useAnatomyStore((s) => s.model.status);
  const placeholder = useAnatomyStore((s) => s.model.active.isPlaceholder);
  const loaded = useAnatomyStore((s) => s.model.totalBytes ? s.model.loadedBytes / s.model.totalBytes : 0);
  const el = useRef<{ root: HTMLDivElement | null; cover: HTMLDivElement | null; line: HTMLParagraphElement | null; caption: HTMLParagraphElement | null; letters: (HTMLSpanElement | null)[]; title: HTMLDivElement | null; tagline: HTMLParagraphElement | null; waiting: HTMLParagraphElement | null }>({
    root: null,
    cover: null,
    line: null,
    caption: null,
    letters: [],
    title: null,
    tagline: null,
    waiting: null,
  });
  const audio = useRef<IntroAudio | null>(null);
  const active = phase === "playing" || phase === "leaving";

  // Without the real model there is nothing to reveal: play the words alone.
  useEffect(() => {
    if (phase === "playing" && mode === "full" && (status === "fallback" || status === "error" || (status === "ready" && placeholder))) useIntroStore.getState().setMode("title");
  }, [phase, mode, status, placeholder]);

  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let last = performance.now();
    let waited = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const s = useIntroStore.getState();
      const ready = s.mode !== "full" || useAnatomyStore.getState().model.status !== "loading";
      if (s.phase === "playing") {
        if (ready) introClock.t += dt;
        else if ((waited += dt) > MODEL_WAIT) s.setMode("title");
        if (introClock.t >= totalFor(s.mode)) return s.finish();
      } else if (s.phase === "leaving") {
        introClock.leave += dt;
        if (introClock.leave >= SKIP_SECONDS) return s.finish();
      } else return;
      paint(s.mode, ready);
      if (s.mode === "full") audio.current?.update(introClock.t, introAt(introClock.t).heartGlow + introAt(introClock.t).motion * 0.4);
      raf = requestAnimationFrame(tick);
    };
    const paint = (m: typeof mode, ready: boolean) => {
      const e = el.current;
      const tx = textAt(m, introClock.t);
      const leave = s01(introClock.leave / SKIP_SECONDS);
      const out = useIntroStore.getState().phase === "leaving" ? 1 - leave : 1;
      if (e.root) e.root.style.opacity = String(tx.overlay * out);
      if (e.cover) e.cover.style.opacity = String(tx.cover * out);
      if (e.waiting) e.waiting.style.opacity = ready ? "0" : "1";
      if (e.line) {
        e.line.style.opacity = String(tx.line);
        e.line.style.filter = `blur(${(1 - tx.line) * 6}px)`;
      }
      if (e.caption) {
        e.caption.textContent = tx.caption?.text ?? "";
        e.caption.style.opacity = String(tx.caption?.opacity ?? 0);
      }
      e.letters.forEach((l, i) => {
        if (!l) return;
        const k = tx.letters[i];
        l.style.opacity = String(k);
        l.style.transform = `translateY(${(1 - k) * 0.35}em)`;
        l.style.filter = k < 1 ? `blur(${(1 - k) * 10}px)` : "none";
        // The sweep crosses the word once: each letter gets its share of it.
        const n = tx.letters.length;
        l.style.setProperty("--sweep", `${((-0.3 + tx.sweep * 1.6) * n - i) * 100}%`);
      });
      if (e.tagline) e.tagline.style.opacity = String(tx.tagline);
    };
    introClock.leave = 0;
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active]);

  // Sound only ever starts from the toggle's own click; it stops with the sequence.
  useEffect(() => {
    if (!active || !sound) return;
    const a = audio.current;
    return () => {
      a?.stop();
      if (audio.current === a) audio.current = null;
    };
  }, [active, sound]);
  useEffect(() => {
    if (phase === "leaving") audio.current?.stop();
  }, [phase]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") useIntroStore.getState().skip();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);

  if (phase === "off") return null;
  const toggleSound = () => {
    const s = useIntroStore.getState();
    if (s.sound) {
      audio.current?.stop();
      audio.current = null;
      s.setSound(false);
    } else {
      audio.current = startIntroAudio();
      s.setSound(!!audio.current);
    }
  };

  return (
    <div ref={(n) => void (el.current.root = n)} className="fixed inset-0 z-50 select-none" role="dialog" aria-label="HUMANX introduction" aria-modal="false">
      {/* Blocks the hub underneath (it has no interface yet) and dims it for the word-only versions. */}
      <div className="absolute inset-0" aria-hidden />
      <div ref={(n) => void (el.current.cover = n)} className="absolute inset-0 bg-[#080d14]" style={{ opacity: phase === "pending" ? 1 : 0 }} aria-hidden />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(8,13,20,0.75)_100%)]" aria-hidden />

      {active && (
        <>
          <p
            ref={(n) => void (el.current.line = n)}
            className="absolute inset-x-6 top-[24vh] text-center lg:top-[40%] font-display text-[clamp(20px,2.6vw,34px)] font-light tracking-[-0.01em] text-[#edf4f7]"
            style={{ opacity: 0 }}
          >
            {LINE}
          </p>

          <div className="absolute inset-x-0 top-[31vh] flex -translate-y-1/2 flex-col lg:top-1/2 items-center gap-5 px-6">
            <div ref={(n) => void (el.current.title = n)} className="font-display drop-shadow-[0_0_24px_rgba(101,214,232,0.14)] text-[clamp(52px,10vw,148px)] font-semibold leading-none tracking-[0.18em]" aria-label={TITLE}>
              {TITLE.split("").map((c, i) => (
                <span key={i} ref={(n) => void (el.current.letters[i] = n)} className="hx-intro-letter inline-block" style={{ opacity: 0 }} aria-hidden>
                  {c}
                </span>
              ))}
            </div>
            <p ref={(n) => void (el.current.tagline = n)} className="font-mono text-[clamp(10px,1.1vw,13px)] tracking-[0.42em] text-[#65d6e8]/85" style={{ opacity: 0 }}>
              {TAGLINE}
            </p>
          </div>

          <p
            ref={(n) => void (el.current.caption = n)}
            className="absolute bottom-24 left-1/2 w-max max-w-[90vw] -translate-x-1/2 text-center font-mono text-[10.5px] uppercase tracking-[0.24em] text-[#edf4f7]/70"
            style={{ opacity: 0 }}
            aria-live="polite"
          />
          <p ref={(n) => void (el.current.waiting = n)} className="absolute bottom-24 left-1/2 -translate-x-1/2 font-mono text-[10.5px] uppercase tracking-[0.22em] text-slate-500 transition-opacity" style={{ opacity: 0 }}>
            Preparing the anatomy model{loaded > 0 && loaded < 1 ? ` · ${Math.round(loaded * 100)}%` : ""}
          </p>

          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 p-5 sm:p-8">
            <button
              type="button"
              onClick={toggleSound}
              aria-pressed={sound}
              className="flex items-center gap-2 rounded-full border border-white/10 bg-[#101923]/70 px-3.5 py-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-slate-300 backdrop-blur transition-colors hover:border-[#65d6e8]/50 hover:text-white"
            >
              {sound ? <Volume2 size={13} /> : <VolumeX size={13} />}
              {sound ? "Sound on" : "Sound off"}
            </button>
            <button
              type="button"
              onClick={() => useIntroStore.getState().skip()}
              className="flex items-center gap-2 rounded-full border border-white/15 bg-[#101923]/70 px-4 py-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-slate-100 backdrop-blur transition-colors hover:border-[#65d6e8]/60 hover:text-white"
            >
              Skip intro <SkipForward size={13} />
              <kbd className="ml-1 hidden rounded border border-white/15 px-1 text-[9px] text-slate-400 sm:inline">Esc</kbd>
            </button>
          </div>
        </>
      )}
    </div>
  );
}

const s01 = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
