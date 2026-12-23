"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Check, ChevronLeft, ChevronRight, Crosshair, ExternalLink, Lock, MessageCircleQuestion } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { toast } from "@/components/ui/toast";
import { ORGANS } from "@/data/organs";
import { PROFILE_BY_ID } from "@/data/diseaseProfiles";
import { useTutorStore } from "@/features/ai-tutor/tutorStore";
import { SEQUENCE_BY_ID } from "@/features/dissection/content/sequences";
import { SIM_BY_ID } from "@/features/living-human/content";
import { track } from "@/features/progress/recorder";
import { openBody, openBodyWith, useAnatomyStore } from "@/lib/store";
import { BLOCK_LABEL, blockHref, blockTitle, courseMinutes, courseState, lessonsOf, questionExplain, questionOptions, questionText, type Block, type Course, type Lesson, type ProgressRow } from "../model";

const AnatomyCanvas = dynamic(() => import("@/components/anatomy/AnatomyCanvas"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center font-mono text-[10.5px] uppercase tracking-[0.16em] text-slate-500">Initialising viewport</div>,
});

/**
 * One course, lesson by lesson. In "student" mode every step is recorded through `record` (the server
 * checks and grades it). In "preview" mode the same screens run on a copy kept in memory: nothing is sent.
 */
/** `explain`: a custom question's explanation, sent by the server once it may be shown (students never receive it in advance). */
export type RecordFn = (lesson: string, block: string, question?: string, given?: string) => Promise<{ ok: boolean; correct?: boolean | null; explain?: string | null; error?: string }>;

export function CoursePlayer({ course, mode, rows: stored, record, startLesson }: { course: Course; mode: "student" | "preview"; rows: ProgressRow[]; record: RecordFn; startLesson?: string | null }) {
  const [local, setLocal] = useState<ProgressRow[]>([]);
  const rows = useMemo(() => [...stored, ...local], [stored, local]);
  const state = useMemo(() => courseState(course, rows), [course, rows]);
  const lessons = lessonsOf(course);
  const [lessonId, setLessonId] = useState<string | null>(() => (startLesson && lessons.some((l) => l.id === startLesson) ? startLesson : (lessons.find((l) => !state.lessons[l.id]?.complete && !state.lessons[l.id]?.locked) ?? lessons[0])?.id ?? null));
  const lesson = lessons.find((l) => l.id === lessonId) ?? null;
  const index = lesson ? lessons.indexOf(lesson) : -1;

  const add = async (l: string, b: string, question?: string, given?: string) => {
    const r = await record(l, b, question, given);
    if (!r.ok) {
      toast(r.error ?? "That didn't save.", { tone: "error" });
      return null;
    }
    setLocal((x) => [...x, { lesson_id: l, block_id: b, kind: question ? "answer" : "block_done", question_id: question ?? null, correct: question ? !!r.correct : null }]);
    return r;
  };

  useEffect(
    () => () => {
      const a = useAnatomyStore.getState();
      a.setHighlight([]);
      a.select(null);
    },
    [],
  );

  if (!lessons.length) return <p className="p-6 text-[13px] text-slate-500">This course has no lessons yet.</p>;

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <nav aria-label="Lessons" className="thin-scroll shrink-0 border-b border-line p-4 lg:w-[270px] lg:overflow-y-auto lg:border-b-0 lg:border-r">
        <p className="text-[12px] text-slate-400">
          {state.completed} of {state.total} lessons complete · about {courseMinutes(course)} min
        </p>
        <div className="mt-2 h-1 rounded-full bg-white/[0.06]">
          <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${state.total ? (state.completed / state.total) * 100 : 0}%` }} />
        </div>
        {course.modules.map((m) => (
          <div key={m.id} className="mt-5">
            <p className="mb-1 text-[11px] uppercase tracking-[0.14em] text-slate-500">{m.title || "Module"}</p>
            <ol>
              {m.lessons.map((l) => {
                const s = state.lessons[l.id];
                return (
                  <li key={l.id}>
                    <button
                      type="button"
                      onClick={() => setLessonId(l.id)}
                      aria-current={l.id === lessonId ? "step" : undefined}
                      className={`flex w-full items-center gap-2 rounded-control px-2 py-1.5 text-left text-[13px] ${l.id === lessonId ? "bg-white/[0.06] text-slate-50" : "text-slate-300 hover:bg-white/[0.03]"}`}
                    >
                      <span className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border ${s.complete ? "border-emerald-400/60 bg-emerald-400/20" : "border-line-strong"}`}>
                        {s.complete ? <Check size={10} className="text-emerald-200" /> : s.locked ? <Lock size={9} className="text-slate-500" /> : null}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{l.title || "Untitled lesson"}</span>
                      {!s.complete && s.fraction > 0 && <span className="text-[11px] tabular-nums text-slate-500">{Math.round(s.fraction * 100)}%</span>}
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
        {state.complete && <p className="mt-6 rounded-control border border-emerald-400/30 p-3 text-[12.5px] text-emerald-100">{mode === "preview" ? "Preview: every lesson completed." : "Course complete."}</p>}
      </nav>

      {lesson && (
        <div key={lesson.id} className="hx-enter flex min-h-0 min-w-0 flex-1 flex-col xl:flex-row">
          <LessonView lesson={lesson} state={state} mode={mode} add={add} />
        </div>
      )}

      {lesson && (
        <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-2 lg:hidden">
          <Button size="sm" icon={ChevronLeft} disabledReason={index <= 0 ? "First lesson" : undefined} onClick={() => setLessonId(lessons[index - 1].id)}>
            Previous
          </Button>
          <Button size="sm" iconEnd={ChevronRight} disabledReason={index >= lessons.length - 1 ? "Last lesson" : undefined} onClick={() => setLessonId(lessons[index + 1].id)}>
            Next
          </Button>
        </div>
      )}
    </div>
  );
}

type Add = (l: string, b: string, question?: string, given?: string) => Promise<{ correct?: boolean | null; explain?: string | null } | null>;

function LessonView({ lesson, state, mode, add }: { lesson: Lesson; state: ReturnType<typeof courseState>; mode: "student" | "preview"; add: Add }) {
  const s = state.lessons[lesson.id];
  const firstExplorer = lesson.blocks.find((b) => b.type === "explorer") ?? null;
  const [shown, setShown] = useState<string | null>(firstExplorer?.id ?? null);
  const hasExplorer = !!firstExplorer;
  const loaded = useAnatomyStore((st) => st.loadedIds.length > 0);
  const body = useAnatomyStore((st) => st.variant);

  useEffect(() => {
    const b = lesson.blocks.find((x) => x.id === shown);
    if (!b || b.type !== "explorer") return;
    if (b.variant) openBody(b.variant);
    else openBodyWith([b.structure]);
    if (!loaded || !useAnatomyStore.getState().loadedIds.length) return;
    const a = useAnatomyStore.getState();
    const ids = [b.structure, ...b.highlight].filter((id) => a.loadedIds.includes(id));
    a.resetVisibility();
    a.setLayerMode(b.layer);
    a.select(a.loadedIds.includes(b.structure) ? b.structure : null);
    a.setHighlight(b.highlight.filter((id) => a.loadedIds.includes(id)));
    if (ids.length) requestAnimationFrame(() => a.sendCamera({ type: "frame", organIds: [...new Set(ids)], direction: [0.2, 0.08, 1], zoom: 1.1 }));
  }, [shown, lesson, loaded, body]);

  return (
    <>
      <article className="thin-scroll min-w-0 flex-1 overflow-y-auto px-5 py-6 sm:px-8">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-cyan-200/60">
          Lesson · about {lesson.minutes} min{s.complete && " · complete"}
        </p>
        <h2 className="mt-1 font-display text-[26px] leading-tight text-medical">{lesson.title || "Untitled lesson"}</h2>
        {lesson.summary && <p className="mt-2 max-w-[640px] text-[13.5px] leading-relaxed text-slate-300">{lesson.summary}</p>}
        {lesson.objectives.length > 0 && (
          <ul className="mt-3 list-disc pl-5 text-[13px] leading-relaxed text-slate-400">
            {lesson.objectives.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-[12px] text-slate-500">{lesson.completion === "pass" ? "Complete by finishing every block and passing every knowledge check." : "Complete by finishing every block."}</p>
        {s.locked && <p className="mt-4 rounded-control border border-warning/35 bg-warning/[0.07] p-3 text-[12.5px] text-amber-100">Finish the earlier lesson{lesson.prerequisites.length > 1 ? "s" : ""} it builds on first. You can read ahead, but progress here starts once they are complete.</p>}
        <ol className="mt-6 flex flex-col gap-4">
          {lesson.blocks.map((b, i) => (
            <li key={b.id}>
              <BlockCard index={i + 1} block={b} done={s.done.has(b.id)} locked={s.locked} lesson={lesson} state={s} mode={mode} add={add} shown={shown === b.id} onShow={() => setShown(b.id)} />
            </li>
          ))}
        </ol>
      </article>
      {hasExplorer && (
        <div className="relative h-[46vh] shrink-0 border-t border-line bg-ink-950 xl:h-auto xl:w-[44%] xl:border-l xl:border-t-0" aria-label="3D view for this lesson">
          <AnatomyCanvas />
        </div>
      )}
    </>
  );
}

function BlockCard({ index, block: b, done, locked, lesson, state, mode, add, shown, onShow }: { index: number; block: Block; done: boolean; locked: boolean; lesson: Lesson; state: ReturnType<typeof courseState>["lessons"][string]; mode: "student" | "preview"; add: Add; shown: boolean; onShow: () => void }) {
  const [busy, setBusy] = useState(false);
  const href = blockHref(b);
  const finish = async () => {
    setBusy(true);
    const r = await add(lesson.id, b.id);
    setBusy(false);
    if (r && mode === "student" && b.type === "explorer") track({ kind: "explored", ref: `organ:${b.structure.replace(/_(left|right)$/, "")}`, world: "course" });
  };
  const doneButton =
    b.type === "check" ? null : done ? (
      <span className="inline-flex items-center gap-1 text-[12.5px] text-emerald-200">
        <Check size={13} /> Done
      </span>
    ) : (
      <Button size="sm" busy={busy} disabledReason={locked ? "Finish the earlier lessons first" : undefined} onClick={() => void finish()}>
        {b.type === "research" ? "I've read these" : b.type === "explorer" || b.type === "tutor" ? "Mark as done" : "I've done this"}
      </Button>
    );

  return (
    <section className={`rounded-card border p-4 transition-colors ${shown ? "border-accent/40" : done ? "border-emerald-400/20" : "border-line"}`}>
      <p className="text-[11px] uppercase tracking-[0.14em] text-slate-500">
        {index} · {BLOCK_LABEL[b.type]}
      </p>
      <h3 className="mt-0.5 text-[15.5px] text-slate-100">{blockTitle(b)}</h3>
      {b.type === "explorer" && (
        <>
          {b.text && <p className="mt-2 whitespace-pre-line text-[13.5px] leading-relaxed text-slate-300">{b.text}</p>}
          {!b.text && ORGANS[b.structure] && <p className="mt-2 text-[13px] leading-relaxed text-slate-400">{ORGANS[b.structure].description}</p>}
          {b.refs.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px]">
              {b.refs.map((r) => (
                <li key={r.url}>
                  <a href={r.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-cyan-200 hover:underline">
                    {r.label} <ExternalLink size={11} />
                  </a>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button size="sm" icon={Crosshair} variant={shown ? "secondary" : "primary"} onClick={onShow}>
              {shown ? "In view" : "Show in 3D"}
            </Button>
            {doneButton}
          </div>
        </>
      )}
      {b.type === "living" && (
        <WorldBlock objective={b.objective} detail={b.interaction || SIM_BY_ID[b.sim].short} detailLabel="What to do" href={href!} world="Living Human" doneButton={doneButton} note={`Level: ${b.level}.`} />
      )}
      {b.type === "dissection" && <WorldBlock objective={null} detail={b.text || (b.guide ? SEQUENCE_BY_ID[b.guide].objective : "")} detailLabel={null} href={href!} world="the Dissection Lab" doneButton={doneButton} />}
      {b.type === "pathology" && (
        <WorldBlock objective={b.objective} detail={b.text || PROFILE_BY_ID[b.disease].healthy} detailLabel={null} href={href!} world="the Pathology Lab" doneButton={doneButton} note={b.compare ? "Opens with the healthy and affected views side by side." : undefined} />
      )}
      {b.type === "tutor" && (
        <>
          {b.instructions && <p className="mt-2 whitespace-pre-line text-[13.5px] leading-relaxed text-slate-300">{b.instructions}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            {(b.prompts.length ? b.prompts : ["Explain this lesson's key idea in simple terms."]).map((p) => (
              <button key={p} type="button" onClick={() => useTutorStore.getState().askInTutor(p, b.topic)} className="inline-flex items-center gap-1.5 rounded-control border border-line px-3 py-1.5 text-left text-[12.5px] text-slate-200 hover:border-accent/50">
                <MessageCircleQuestion size={13} className="shrink-0 text-cyan-200" /> {p}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[11.5px] text-slate-500">Answers come from the HUMANX tutor, which says when it is unsure and links its sources.</p>
          <div className="mt-3">{doneButton}</div>
        </>
      )}
      {b.type === "research" && (
        <>
          {b.task && <p className="mt-2 whitespace-pre-line text-[13.5px] leading-relaxed text-slate-300">{b.task}</p>}
          <ul className="mt-3 flex flex-col gap-2.5">
            {b.papers.map((p) => (
              <li key={p.id} className="rounded-control border border-line p-3">
                <Link href={`/research/paper/${p.id}`} target="_blank" className="text-[13.5px] font-medium leading-snug text-slate-100 hover:text-cyan-100">
                  {p.title}
                </Link>
                <p className="mt-0.5 text-[12px] text-slate-500">{[p.authors, p.journal, p.year].filter(Boolean).join(" · ")}</p>
                {p.note && <p className="mt-1.5 text-[12.5px] text-slate-300"><span className="text-slate-500">Why read it: </span>{p.note}</p>}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11.5px] text-slate-500">Papers open in the Research Lab in a new tab, with their source record, evidence details and reading tools. HUMANX cannot see what you read there, so you mark it done yourself.</p>
          <div className="mt-3">{doneButton}</div>
        </>
      )}
      {b.type === "check" && <CheckBlock block={b} lesson={lesson} state={state.checks[b.id]} locked={locked} mode={mode} add={add} />}
    </section>
  );
}

function WorldBlock({ objective, detail, detailLabel, href, world, doneButton, note }: { objective: string | null; detail: string; detailLabel: string | null; href: string; world: string; doneButton: React.ReactNode; note?: string }) {
  return (
    <>
      {objective && (
        <p className="mt-2 text-[13.5px] text-slate-200">
          <span className="text-slate-500">Objective: </span>
          {objective}
        </p>
      )}
      {detail && (
        <p className="mt-1.5 whitespace-pre-line text-[13px] leading-relaxed text-slate-400">
          {detailLabel && <span className="text-slate-500">{detailLabel}: </span>}
          {detail}
        </p>
      )}
      {note && <p className="mt-1.5 text-[12px] text-slate-500">{note}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <a href={href} target="_blank" rel="noopener" className="inline-flex h-8 items-center gap-1.5 rounded-control bg-accent px-3 text-[12.5px] font-medium text-[#06141a] hover:brightness-110">
          Open in {world} <ExternalLink size={12} />
        </a>
        {doneButton}
      </div>
      <p className="mt-2 text-[11.5px] text-slate-500">Opens in a new tab. HUMANX cannot see what you do there, so you mark it done yourself.</p>
    </>
  );
}

function CheckBlock({ block, lesson, state, locked, mode, add }: { block: Extract<Block, { type: "check" }>; lesson: Lesson; state: ReturnType<typeof courseState>["lessons"][string]["checks"][string]; locked: boolean; mode: "student" | "preview"; add: Add }) {
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [result, setResult] = useState<Record<string, boolean>>({});
  const [explained, setExplained] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  return (
    <div className="mt-3 flex flex-col gap-5">
      <p className="text-[12px] text-slate-500">
        Pass mark {block.passPct}% · {block.attempts ? `${block.attempts} attempt${block.attempts > 1 ? "s" : ""} per question` : "unlimited attempts"}
        {state.answered > 0 && ` · ${state.right} of ${state.total} right${state.passed ? " · passed" : ""}`}
      </p>
      {block.questions.map((q, i) => {
        const used = state.attemptsUsed[q.id] ?? 0;
        const left = block.attempts ? block.attempts - used : Infinity;
        const last = q.id in result ? result[q.id] : q.id in state.latest ? state.latest[q.id] : null;
        const canTry = left > 0 && last !== true && !locked;
        return (
          <fieldset key={q.id} className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-[13.5px] text-slate-100">
              {i + 1}. {questionText(q)}
            </legend>
            {questionOptions(q).map((o) => (
              <label key={o} className={`flex cursor-pointer items-center gap-2 rounded-control border px-3 py-2 text-[13px] ${picked[q.id] === o ? "border-accent/50 text-slate-50" : "border-line text-slate-300"} ${canTry ? "" : "cursor-default opacity-70"}`}>
                <input type="radio" name={`${block.id}-${q.id}`} value={o} checked={picked[q.id] === o} disabled={!canTry} onChange={() => setPicked((p) => ({ ...p, [q.id]: o }))} className="accent-cyan-400" />
                {o}
              </label>
            ))}
            <div className="flex flex-wrap items-center gap-3">
              {canTry && (
                <Button
                  size="sm"
                  busy={busy === q.id}
                  disabledReason={picked[q.id] ? undefined : "Choose an answer"}
                  onClick={async () => {
                    setBusy(q.id);
                    const r = await add(lesson.id, block.id, q.id, picked[q.id]);
                    setBusy(null);
                    if (!r) return;
                    setResult((x) => ({ ...x, [q.id]: !!r.correct }));
                    if (r.explain) setExplained((x) => ({ ...x, [q.id]: r.explain! }));
                    if (mode === "student" && q.source === "arena") track({ kind: "answered", ref: q.arena, correct: !!r.correct, world: "course" });
                  }}
                >
                  Check answer
                </Button>
              )}
              {last !== null && <span className={`text-[12.5px] ${last ? "text-emerald-200" : "text-red-200"}`}>{last ? "Right." : left > 0 ? "Not quite. Try again." : "Not right."}</span>}
              {block.attempts > 0 && last !== true && <span className="text-[12px] text-slate-500">{Math.max(0, left)} attempt{left === 1 ? "" : "s"} left</span>}
            </div>
            {(last === true || (last === false && left <= 0)) && (explained[q.id] || questionExplain(q)) && <p className="text-[12.5px] leading-relaxed text-slate-400">{explained[q.id] || questionExplain(q)}</p>}
          </fieldset>
        );
      })}
    </div>
  );
}
