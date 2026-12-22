"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useShallow } from "zustand/react/shallow";
import { BookmarkX, Box, MessageCircle, Plus, Route, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState, ProgressBar, SkeletonText } from "@/components/ui/feedback";
import { CheckDraw, Odometer } from "@/components/ui/motion/numbers";
import { toast } from "@/components/ui/toast";
import { confirmAction } from "@/components/ui/confirm";
import { baseName, getTopic, membersOfBase, topicHref, type Topic, type TopicKey } from "@/data/topics";
import { useTutorStore } from "@/features/ai-tutor/tutorStore";
import { loadArena, useArenaStore } from "@/features/challenge-arena/arenaStore";
import { levelFor } from "@/features/challenge-arena/scoring";
import { SEQUENCE_BY_ID } from "@/features/dissection/content/sequences";
import { useLabStore as useDissectionStore } from "@/features/dissection/labStore";
import { useLabStore as usePathologyStore } from "@/features/pathology-lab/labStore";
import { TOURS } from "@/features/tour-guide/tourSteps";
import { useLearningStore, type Attempt } from "../learningStore";
import { bestAttempt, totals } from "../progress";
import { TopicPicker } from "./TopicPicker";

const linkButton = "inline-flex h-8 items-center gap-1.5 rounded-control border border-line-strong px-2.5 text-[12px] text-slate-200 transition-colors hover:border-accent/50 hover:text-slate-50";

function Figure({ label, value, suffix, note }: { label: string; value: number; suffix?: string; note: string }) {
  return (
    <div>
      <dt className="text-[13px] text-slate-300">{label}</dt>
      <dd>
        <Odometer value={value} suffix={suffix} className="mt-1 font-display text-[34px] text-medical" />
        <p className="text-[12.5px] leading-snug text-slate-500">{note}</p>
      </dd>
    </div>
  );
}

/** Three honest steps for one topic: looked at, lesson finished, quiz result. */
function PlanRow({ topic, explored, lesson, best, onAsk }: { topic: Topic; explored: boolean; lesson: boolean; best: Attempt | null; onAsk: (k: TopicKey) => void }) {
  const { togglePlan } = useLearningStore.getState();
  const href = topicHref(topic);
  const step = (on: boolean, text: string) => (
    <span className={`flex items-center gap-1 ${on ? "text-emerald-200" : "text-slate-500"}`}>
      {on ? <CheckDraw size={12} /> : <span aria-hidden className="h-2.5 w-2.5 rounded-full border border-slate-600" />}
      {text}
    </span>
  );
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
      <div className="min-w-[200px] flex-1">
        <p className="text-[14px] text-slate-100">{topic.title}</p>
        <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px]">
          {step(explored, explored ? "Explored" : "Not explored")}
          {step(lesson, lesson ? "Lesson finished" : "No lesson finished")}
          {step(!!best, best ? `Best quiz: ${best.correct} of ${best.total}` : "No quiz yet")}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {href && (
          <Link href={href} className={linkButton}>
            <Box size={13} aria-hidden /> View in 3D
          </Link>
        )}
        <Button size="sm" icon={MessageCircle} onClick={() => onAsk(topic.key)}>
          Ask
        </Button>
        <button type="button" aria-label={`Remove ${topic.title} from your topics`} onClick={() => togglePlan(topic.key)} className="grid h-8 w-8 place-items-center rounded-control text-slate-500 hover:text-slate-100">
          <X size={14} />
        </button>
      </div>
    </li>
  );
}

export function LearnView({ onAsk, onNotes }: { onAsk: (key: TopicKey) => void; onNotes: () => void }) {
  const s = useLearningStore();
  const dissection = useDissectionStore((x) => x.progress);
  const pathology = usePathologyStore((x) => x.progress);
  const arena = useArenaStore(useShallow((x) => ({ xp: x.xp, finished: x.totals.finished })));
  const [choosing, setChoosing] = useState(false);
  useEffect(() => {
    loadArena();
    useDissectionStore.getState().hydrateProgress();
    usePathologyStore.getState().loadProgress();
  }, []);
  if (!s.ready) return <SkeletonText rows={4} />;

  const t = totals({ explored: s.explored, lessons: s.lessons, attempts: s.attempts, dissection, pathology, guideTitle: (id) => SEQUENCE_BY_ID[id]?.title ?? null });
  const started = t.explored.size + t.lessons.length + t.answered + s.notes.length > 0;
  const planned = s.plan.flatMap((k) => getTopic(k) ?? []);
  const recent = Object.entries(s.explored)
    .sort((a, b) => b[1].last - a[1].last)
    .flatMap(([k]) => getTopic(k) ?? [])
    .slice(0, 10);
  const doneTour = (id: string) => Object.hasOwn(s.lessons, `tour:${id}`);

  return (
    <div className="flex flex-col gap-12">
      <section aria-labelledby="hx-progress">
        <h2 id="hx-progress" className="font-display text-[26px] leading-tight text-medical">
          Your progress
        </h2>
        {started ? (
          <>
            <dl className="mt-5 grid grid-cols-2 gap-x-8 gap-y-6 lg:grid-cols-4">
              <Figure label="Topics explored" value={t.explored.size} note={`of ${t.topics} in HUMANX`} />
              <Figure label="Lessons finished" value={t.lessons.length} note="Tours, dissections and investigations" />
              <Figure label="Quiz answers right" value={t.answered ? Math.round((t.correct / t.answered) * 100) : 0} suffix="%" note={t.answered ? `${t.correct} of ${t.answered} on the first try` : "No questions answered yet"} />
              <Figure label="Saved notes" value={s.notes.length} note="Kept in this browser" />
            </dl>
            <ProgressBar value={t.explored.size} max={t.topics} label="Topics explored" className="mt-6" />
          </>
        ) : (
          <EmptyState title="Nothing recorded yet">Look at a structure, finish a tour or take a quiz. What you do shows up here, and only what you do.</EmptyState>
        )}
      </section>

      <section aria-labelledby="hx-plan">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="hx-plan" className="font-display text-[20px] text-medical">
            Topics you are studying
          </h2>
          <Button size="sm" icon={choosing ? X : Plus} onClick={() => setChoosing(!choosing)}>
            {choosing ? "Done choosing" : "Choose topics"}
          </Button>
        </div>
        {choosing && (
          <div className="mt-4 border-y border-line py-5">
            <TopicPicker label="Find a topic to study" chosen={(k) => s.plan.includes(k)} onPick={s.togglePlan} />
          </div>
        )}
        {planned.length ? (
          <ul className="mt-2 divide-y divide-line">
            {planned.map((p) => (
              <PlanRow key={p.key} topic={p} explored={t.explored.has(p.key)} lesson={t.lessons.some((l) => l.topic === p.key)} best={bestAttempt(p.key, s.attempts)} onAsk={onAsk} />
            ))}
          </ul>
        ) : (
          !choosing && <p className="mt-2 text-[13.5px] text-slate-400">Choose what you are learning to see how far you have got with each topic.</p>
        )}
      </section>

      <section aria-labelledby="hx-arena" className="flex flex-wrap items-center justify-between gap-4 border-y border-line py-5">
        <div>
          <h2 id="hx-arena" className="font-display text-[20px] text-medical">
            Challenge Arena
          </h2>
          <p className="mt-1 text-[13.5px] text-slate-400">
            {arena.finished ? `Level ${levelFor(arena.xp).level}, ${arena.finished} ${arena.finished === 1 ? "challenge" : "challenges"} finished. The arena keeps its own record.` : "Find structures on the 3D body, solve teaching cases and master one system at a time."}
          </p>
        </div>
        <Link href="/arena" className={linkButton}>
          Enter the arena
        </Link>
      </section>

      <section aria-labelledby="hx-tours">
        <h2 id="hx-tours" className="font-display text-[20px] text-medical">
          Guided tours in the 3D body
        </h2>
        <ul className="mt-3 grid gap-x-8 sm:grid-cols-2">
          {Object.values(TOURS).map((tour) => (
            <li key={tour.id} className="border-t border-line">
              <Link href={`/explorer?tour=${tour.id}`} className="flex min-h-14 items-center gap-3 py-2 text-slate-200 transition-colors hover:text-medical">
                {doneTour(tour.id) ? <CheckDraw size={15} label="Finished" /> : <Route size={15} aria-hidden className="shrink-0 text-accent" />}
                <span className="flex-1 text-[13.5px]">{tour.title}</span>
                <span className="text-[12.5px] text-slate-500">{tour.steps.length} stops</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-10 md:grid-cols-2">
        <section aria-labelledby="hx-bookmarks">
          <h2 id="hx-bookmarks" className="font-display text-[20px] text-medical">
            Bookmarked structures
          </h2>
          {s.bookmarks.length ? (
            <ul className="mt-2 divide-y divide-line">
              {s.bookmarks.map((b) => (
                <li key={b} className="flex items-center justify-between">
                  <Link href={`/explorer?focus=${membersOfBase(b)[0]}`} className="flex min-h-11 flex-1 items-center text-[13.5px] text-slate-200 hover:text-accent">
                    {baseName(b)}
                  </Link>
                  <button type="button" aria-label={`Remove the bookmark for ${baseName(b)}`} onClick={() => s.toggleBookmark(b)} className="grid h-9 w-9 place-items-center rounded-control text-slate-500 hover:text-slate-100">
                    <BookmarkX size={14} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[13.5px] leading-relaxed text-slate-400">Select a structure in the Body Explorer and choose Bookmark to keep it here.</p>
          )}
        </section>
        <section aria-labelledby="hx-recent">
          <h2 id="hx-recent" className="font-display text-[20px] text-medical">
            Recently explored
          </h2>
          {recent.length ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {recent.map((r) => (
                <button key={r.key} type="button" onClick={() => useTutorStore.getState().setQuiz(r.key)} className="min-h-9 rounded-control border border-line px-3 text-[13px] text-slate-300 hover:border-accent/50 hover:text-slate-50">
                  Quiz: {r.title}
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-[13.5px] text-slate-400">Topics you spend a few seconds on appear here, ready to review.</p>
          )}
          {t.lessons.length > 0 && (
            <>
              <h3 className="mb-1 mt-6 text-[13.5px] font-medium text-slate-200">Finished lessons</h3>
              <ul className="flex flex-col gap-1.5">
                {t.lessons.map((l, i) => (
                  <li key={i} className="flex items-center gap-2 text-[13px] text-slate-300">
                    <CheckDraw size={13} /> {l.title}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>

      <footer className="flex flex-wrap items-center gap-2 border-t border-line pt-4 text-[12.5px] text-slate-500">
        <p className="flex-1">This record is kept only in this browser. Progress in the two labs is cleared inside each lab.</p>
        <Button size="sm" variant="ghost" onClick={onNotes}>
          Open your notes
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={!Object.keys(s.explored).length && !s.attempts.length && !Object.keys(s.lessons).length}
          onClick={async () => {
            const ok = await confirmAction({ title: "Clear your progress?", body: "Explored topics, finished tours and quiz results are removed. Your notes, bookmarks and chosen topics stay.", confirm: "Clear progress" });
            if (ok) toast("Progress cleared", { action: { label: "Undo", run: s.clearProgress() } });
          }}
        >
          Clear progress
        </Button>
      </footer>
    </div>
  );
}
