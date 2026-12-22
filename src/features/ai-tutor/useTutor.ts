"use client";

import { useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getTopic } from "@/data/topics";
import { track } from "@/features/progress/recorder";
import { worldOfPath } from "@/features/progress/worlds";
import { useLearningStore } from "@/features/learning/learningStore";
import type { TutorAction } from "./actions";
import { ask, contextFor } from "./ask";
import { runAction } from "./runAction";
import { useTutorStore } from "./tutorStore";
import type { TutorContext } from "./types";
import { suggestActions, understand } from "./understand";

/** Asking and acting, for any page that shows the tutor. */
export function useTutor(view: TutorContext) {
  const path = usePathname();
  const router = useRouter();

  const act = useCallback(
    async (action: TutorAction, messageId?: string, fromText = false) => {
      const { ok, text, highlight } = await runAction(action, { path, push: (href) => router.push(href), fromText });
      if (messageId) useTutorStore.getState().update(messageId, { outcome: text ? { ok, text, highlight } : undefined });
    },
    [path, router],
  );

  const submit = useCallback(
    async (question: string) => {
      const ctx = contextFor(question, view);
      const u = understand(question, ctx);
      // "Quiz me on this" opens the quiz straight away: there is nothing to explain first.
      if (u.command && u.wantsQuiz && u.topic && !u.personal) return act({ type: "startKnowledgeCheck", topic: u.topic });
      const reply = await ask(question, view);
      if (!reply?.answer || reply.status !== "done") return;
      const topic = getTopic(reply.answer.topic);
      if (topic) useLearningStore.getState().visit(topic.key);
      // Activity only: asking is never scored and earns no XP. The question text is not recorded.
      track({ kind: "tutor_question", ref: topic?.key ?? "general", world: worldOfPath(window.location.pathname) });
      // A typed command is carried out only if HUMANX's own reading of the words calls for it,
      // never because an AI answer suggested it. Leaving the page is confirmed first.
      const next = suggestActions(u, ctx)[0];
      const asked = next && (next.type === "startGuidedTour" ? u.wantsTour : next.type !== "startKnowledgeCheck");
      if (u.command && asked && !reply.answer.safetyNote) await act(next, reply.id, true);
    },
    [act, view],
  );

  return { act, submit };
}
