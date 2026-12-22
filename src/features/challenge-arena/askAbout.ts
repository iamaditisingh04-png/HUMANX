import { ask } from "@/features/ai-tutor/ask";
import { useTutorStore } from "@/features/ai-tutor/tutorStore";
import type { TutorContext } from "@/features/ai-tutor/types";
import { challengeContext } from "@/features/ai-tutor/useTutorContext";
import { useLearningStore } from "@/features/learning/learningStore";

/** Opens HUMANX Intelligence and asks about an answered question, with the question and the answer given. */
export function askAbout(challenge: NonNullable<TutorContext["challenge"]>, text: string) {
  useTutorStore.setState({ open: true, quiz: null, challenge });
  void ask(text, challengeContext(challenge, useLearningStore.getState().level));
}
