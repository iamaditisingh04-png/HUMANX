"use client";

import { useEffect } from "react";
import { loadConversations, useTutorStore } from "@/features/ai-tutor/tutorStore";
import { contextTopic, hasScene, useTutorContext } from "@/features/ai-tutor/useTutorContext";
import { guardVoice, loadVoiceChoice } from "@/features/ai-tutor/voice";
import { importHistory, startProgress, track } from "@/features/progress/recorder";
import { importOnce } from "@/features/progress/history";
import { startAccount } from "@/features/progress/account";
import { worldOfPath } from "@/features/progress/worlds";
import { loadLearning, useLearningStore } from "./learningStore";

/** Long enough that clicking past a structure does not count as having explored it. */
const DWELL_MS = 3000;

/** Runs on every page: loads the student's record and notes which topics they really look at. */
export function useActivity() {
  const ctx = useTutorContext();
  // Only looking at a structure in a 3D world counts as exploring it (not reading about it elsewhere).
  const topic = hasScene(ctx.world) ? contextTopic(ctx) : null;
  const ready = useLearningStore((s) => s.ready);

  useEffect(() => {
    loadLearning();
    startProgress();
    importHistory(importOnce());
    startAccount();
    loadConversations();
    loadVoiceChoice();
    return guardVoice();
  }, []);

  useEffect(() => {
    if (!topic || !ready) return;
    const timer = setTimeout(() => {
      if (document.hidden || useTutorStore.getState().quiz) return;
      useLearningStore.getState().visit(topic);
      track({ kind: "explored", ref: topic, world: worldOfPath(window.location.pathname) });
    }, DWELL_MS);
    return () => clearTimeout(timer);
  }, [topic, ready]);
}
