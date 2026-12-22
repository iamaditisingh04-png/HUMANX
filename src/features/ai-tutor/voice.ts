"use client";

import { create } from "zustand";

/**
 * Voice, both ways, with the browser's own speech features. HUMANX never records, receives or
 * stores audio. The microphone only opens after a click, for one question, and closes by itself.
 */
export type MicProblem = "unsupported" | "insecure" | "denied" | "no-mic" | "no-speech" | "network" | "unknown";
export const MIC_HELP: Record<MicProblem, { what: string; fix: string }> = {
  unsupported: { what: "This browser can't turn speech into text.", fix: "Type your question instead. Voice questions work in current versions of Chrome, Edge and Safari." },
  insecure: { what: "The microphone needs a secure connection.", fix: "Open HUMANX with https, or type your question instead." },
  denied: { what: "The microphone is blocked for HUMANX.", fix: "Select the icon beside the web address, allow the microphone, then try again. On a phone, also check the browser's permission in the system settings." },
  "no-mic": { what: "No working microphone was found.", fix: "Connect a microphone or close other apps that are using it, then try again." },
  "no-speech": { what: "Nothing was heard.", fix: "Check that your microphone is not muted, then try again and speak after the status says “Listening”." },
  network: { what: "The browser's speech service could not be reached.", fix: "Check your connection and try again, or type your question." },
  unknown: { what: "Voice input stopped unexpectedly.", fix: "Try again, or type your question." },
};

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type RecognitionClass = new () => Recognition;
const recognitionClass = (): RecognitionClass | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};
export const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window;

interface VoiceState {
  mic: "off" | "starting" | "listening" | "finishing";
  heard: string;
  problem: MicProblem | null;
  /** The student has read how voice input works and agreed to use it. */
  agreed: boolean;
  speaking: { id: string; paused: boolean } | null;
}
export const useVoice = create<VoiceState>(() => ({ mic: "off", heard: "", problem: null, agreed: false, speaking: null }));

const AGREED = "humanx-voice-agreed";
export function loadVoiceChoice() {
  try {
    if (localStorage.getItem(AGREED) === "1") useVoice.setState({ agreed: true });
  } catch {
    // Ask again next time.
  }
}
export function agreeToVoice() {
  useVoice.setState({ agreed: true });
  try {
    localStorage.setItem(AGREED, "1");
  } catch {
    // Remembered for this visit only.
  }
}

let current: Recognition | null = null;
let limit: ReturnType<typeof setTimeout> | undefined;
const MAX_LISTEN_MS = 30_000;

const PROBLEM: Record<string, MicProblem> = { "not-allowed": "denied", "service-not-allowed": "denied", "audio-capture": "no-mic", "no-speech": "no-speech", network: "network" };

/** Listens for one question. `onText` receives the words; they are put in the box, never sent by themselves. */
export async function listen(onText: (text: string) => void) {
  if (current) return;
  stopSpeaking(); // or it would hear itself
  const Recognizer = recognitionClass();
  const problem = !window.isSecureContext ? "insecure" : !Recognizer ? "unsupported" : null;
  if (problem || !Recognizer) {
    useVoice.setState({ problem: problem ?? "unsupported", mic: "off" });
    return;
  }
  const rec = new Recognizer();
  current = rec;
  useVoice.setState({ mic: "starting", heard: "", problem: null });
  rec.lang = navigator.language.startsWith("en") ? navigator.language : "en-US";
  rec.continuous = false;
  rec.interimResults = true;
  let failed = false;
  rec.onstart = () => useVoice.setState({ mic: "listening" });
  rec.onresult = (e) => useVoice.setState({ heard: Array.from(e.results, (r) => r[0]?.transcript ?? "").join(" ").replace(/\s+/g, " ").trim() });
  rec.onerror = (e) => {
    if (e.error === "aborted") return;
    failed = true;
    useVoice.setState({ problem: PROBLEM[e.error] ?? "unknown" });
  };
  rec.onend = () => {
    if (current !== rec) return;
    current = null;
    clearTimeout(limit);
    const { heard } = useVoice.getState();
    useVoice.setState({ mic: "off", heard: "" });
    if (heard) onText(heard);
    else if (!failed && !cancelling) useVoice.setState({ problem: "no-speech" });
    cancelling = false;
  };
  try {
    rec.start();
    limit = setTimeout(stopListening, MAX_LISTEN_MS);
  } catch {
    current = null;
    useVoice.setState({ mic: "off", problem: "unknown" });
  }
}

let cancelling = false;
/** Closes the microphone and keeps what was heard. */
export function stopListening() {
  if (!current) return;
  useVoice.setState({ mic: "finishing" });
  current.stop();
}
/** Closes the microphone and throws away what was heard. */
export function cancelListening() {
  if (!current) return;
  cancelling = true;
  useVoice.setState({ heard: "" });
  const rec = current;
  rec.onresult = null;
  rec.abort();
}
export const dismissProblem = () => useVoice.setState({ problem: null });

// ── Reading aloud. Text is spoken sentence by sentence, so pausing works the same in every
// browser: it stops, remembers the sentence, and starts again from there.
let queue: string[] = [];
let at = 0;
let run = 0;

function speakNext(id: string) {
  const mine = ++run;
  if (at >= queue.length) {
    useVoice.setState({ speaking: null });
    return;
  }
  const u = new SpeechSynthesisUtterance(queue[at]);
  u.lang = "en-US";
  u.onend = () => {
    if (mine !== run) return;
    at++;
    speakNext(id);
  };
  u.onerror = () => {
    // Another voice (a guided tour) took over, or the browser refused: show it as stopped.
    if (mine === run) useVoice.setState({ speaking: null });
  };
  window.speechSynthesis.speak(u);
}

export function speak(id: string, text: string) {
  if (!canSpeak()) return;
  stopSpeaking();
  queue = (text.replace(/https?:\S+/g, "").match(/[^.!?\n]+[.!?]*/g) ?? []).map((s) => s.replace(/^[-\s]+/, "").replace(/→/g, " to ").trim()).filter(Boolean);
  at = 0;
  useVoice.setState({ speaking: { id, paused: false } });
  speakNext(id);
}
export function pauseSpeaking() {
  const { speaking } = useVoice.getState();
  if (!speaking) return;
  run++;
  window.speechSynthesis.cancel();
  useVoice.setState({ speaking: { ...speaking, paused: true } });
}
export function resumeSpeaking() {
  const { speaking } = useVoice.getState();
  if (!speaking) return;
  useVoice.setState({ speaking: { ...speaking, paused: false } });
  speakNext(speaking.id);
}
export function stopSpeaking() {
  if (!useVoice.getState().speaking) return;
  run++;
  window.speechSynthesis.cancel();
  useVoice.setState({ speaking: null });
}

/** Leaving the page or hiding the tab always closes the microphone. */
export function guardVoice() {
  const hide = () => {
    if (document.hidden) cancelListening();
  };
  document.addEventListener("visibilitychange", hide);
  return () => {
    document.removeEventListener("visibilitychange", hide);
    cancelListening();
    stopSpeaking();
  };
}
