"use client";

import { EmptyState } from "@/components/ui/feedback";
import type { TopicKey } from "@/data/topics";
import { useTutorStore } from "@/features/ai-tutor/tutorStore";
import { useLearningStore } from "../learningStore";
import { bestAttempt } from "../progress";
import { QuizRunner } from "./QuizRunner";
import { TopicPicker, topicTitle } from "./TopicPicker";

/** Nothing can be asked fairly about a system with no structures and no lessons in HUMANX. */
const NO_QUIZ: TopicKey[] = ["system:reproductive"];

const day = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });

export function QuizView() {
  const quiz = useTutorStore((s) => s.quiz);
  const attempts = useLearningStore((s) => s.attempts);
  const { setQuiz } = useTutorStore.getState();
  if (quiz)
    return (
      <div className="max-w-[640px]">
        <QuizRunner key={quiz.key} topic={quiz.topic} onClose={() => setQuiz(null)} closeLabel="Choose another topic" />
      </div>
    );
  const recent = [...attempts].reverse().slice(0, 8);
  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div>
        <h2 className="font-display text-[26px] leading-tight text-medical">Test what you know</h2>
        <p className="measure mb-6 mt-1.5 text-[13.5px] leading-relaxed text-slate-400">Choose a topic for six questions. Start a quiz from the Body Explorer to get “find it in 3D” questions as well.</p>
        <TopicPicker label="Find a topic" chosen={() => false} onPick={setQuiz} exclude={NO_QUIZ} />
      </div>
      <aside>
        <h3 className="mb-2 text-[14px] font-medium text-slate-100">Your results</h3>
        {!recent.length ? (
          <EmptyState title="No quizzes finished yet">Your first-try score appears here when you finish one.</EmptyState>
        ) : (
          <ul className="divide-y divide-line">
            {recent.map((a) => {
              const best = bestAttempt(a.topic, attempts);
              return (
                <li key={a.at}>
                  <button type="button" onClick={() => setQuiz(a.topic)} className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left hover:text-slate-50">
                    <span className="text-[13px] text-slate-200">
                      {topicTitle(a.topic)}
                      <span className="block text-[12px] text-slate-500">
                        {day.format(a.at)}
                        {best === a && attempts.filter((x) => x.topic === a.topic).length > 1 && " · your best"}
                      </span>
                    </span>
                    <span className="shrink-0 text-[13px] tabular-nums text-slate-300">
                      {a.correct} of {a.total}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </aside>
    </div>
  );
}
