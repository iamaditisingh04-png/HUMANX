"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { Button } from "@/components/ui/Button";
import { confirmAction } from "@/components/ui/confirm";
import { EmptyState, ErrorNotice, SkeletonText } from "@/components/ui/feedback";
import { toast } from "@/components/ui/toast";
import { SYSTEMS } from "@/data/systems";
import { useAccount } from "@/features/progress/account";
import { pathById } from "@/features/progress/paths";
import { AccountPanel } from "@/features/progress/ui/AccountPanel";
import { call, useJson } from "../client";
import { ASSIGNMENT_LABEL, assignmentStatus, courseMinutes, courseState, lessonsOf, type Assignment, type Course, type ProgressRow } from "../model";
import { CoursePlayer } from "./CoursePlayer";
import { duration } from "./Discover";

interface Data {
  course: Course;
  access: "open" | "code";
  enrolled: boolean;
  progress: ProgressRow[];
  assignments: Assignment[];
}

export function CoursePage({ id }: { id: string }) {
  const status = useAccount((s) => s.status);
  const signedIn = status === "signed-in";
  const { data, error, reload } = useJson<Data>(signedIn ? `/api/courses/${id}` : null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [learning, setLearning] = useState(false);
  const startLesson = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("lesson") : null;

  // ?lesson= (from My learning) opens that lesson straight away.
  useEffect(() => {
    if (startLesson && data?.enrolled) setLearning(true);
  }, [startLesson, data?.enrolled]);

  const enroll = async () => {
    setBusy(true);
    const r = await call(`/api/courses/${id}`, { method: "POST", body: { action: "enroll", code } });
    setBusy(false);
    if (!r.ok) return toast(r.error, { tone: "error" });
    toast("Enrolled");
    await reload();
    setLearning(true);
  };

  const body = () => {
    if (status === "unavailable") return <EmptyState title="Courses need accounts">Accounts are not set up on this HUMANX server yet.</EmptyState>;
    if (status === "loading") return <SkeletonText rows={4} />;
    if (!signedIn)
      return (
        <div className="max-w-[420px]">
          <p className="mb-3 text-[13.5px] text-slate-200">Sign in to open this course.</p>
          <AccountPanel />
        </div>
      );
    if (error)
      return (
        <ErrorNotice what={error} fix="The course may have been unpublished.">
          <Link href="/courses" className="mt-2 inline-block text-[12.5px] text-cyan-200 hover:underline">
            All courses
          </Link>
        </ErrorNotice>
      );
    if (!data) return <SkeletonText rows={4} />;
    const c = data.course;
    const state = courseState(c, data.progress);
    const path = c.path ? pathById(c.path) : null;
    return (
      <div className="flex max-w-[860px] flex-col gap-6">
        <div>
          <p className="text-[12px] text-slate-500">
            {c.systems.map((s) => SYSTEMS.find((x) => x.id === s)?.name).join(" · ") || "General anatomy"} · {lessonsOf(c).length} lessons · about {duration(courseMinutes(c))}
          </p>
          <h1 className="mt-1 font-display text-[32px] leading-tight text-medical">{c.title}</h1>
          <p className="mt-3 whitespace-pre-line text-[14px] leading-relaxed text-slate-300">{c.summary}</p>
        </div>
        {c.objectives.length > 0 && (
          <section>
            <h2 className="mb-1.5 font-display text-[18px] text-medical">You will be able to</h2>
            <ul className="list-disc pl-5 text-[13.5px] leading-relaxed text-slate-300">
              {c.objectives.map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ul>
          </section>
        )}
        {path && (
          <p className="text-[13px] text-slate-400">
            Builds on the learning path{" "}
            <Link href={`/learning?path=${path.id}`} className="text-cyan-200 hover:underline">
              {path.title}
            </Link>
            . Your answers here also count towards it.
          </p>
        )}
        <section>
          <h2 className="mb-2 font-display text-[18px] text-medical">Lessons</h2>
          {c.modules.map((m) => (
            <div key={m.id} className="mb-3">
              <p className="text-[11.5px] uppercase tracking-[0.14em] text-slate-500">{m.title}</p>
              <ol className="mt-1">
                {m.lessons.map((l) => (
                  <li key={l.id} className="flex justify-between gap-3 border-b border-line py-1.5 text-[13.5px] last:border-b-0">
                    <span className="text-slate-200">{l.title}</span>
                    <span className="shrink-0 text-[12px] text-slate-500">{data.enrolled && state.lessons[l.id].complete ? "Complete" : `${l.minutes} min`}</span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </section>
        {data.enrolled && data.assignments.length > 0 && (
          <section>
            <h2 className="mb-2 font-display text-[18px] text-medical">Assigned</h2>
            <ul>
              {data.assignments.map((a) => (
                <li key={a.id} className="flex justify-between gap-3 border-b border-line py-1.5 text-[13px] last:border-b-0">
                  <span className="text-slate-200">
                    {a.title}
                    {a.due_at && <span className="text-slate-500"> · due {new Date(a.due_at).toLocaleDateString()}</span>}
                  </span>
                  <span className="text-slate-400">{ASSIGNMENT_LABEL[assignmentStatus(a, c, state, Date.now())]}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
          {data.enrolled ? (
            <>
              <Button variant="primary" onClick={() => setLearning(true)}>
                {state.started ? "Continue" : "Start the course"}
              </Button>
              <span className="text-[12.5px] text-slate-400">
                {state.completed} of {state.total} lessons complete
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => {
                  if (!(await confirmAction({ title: "Leave this course?", body: "It is removed from your courses and assignments. Your progress is kept and comes back if you enrol again.", confirm: "Leave" }))) return;
                  const r = await call(`/api/courses/${id}`, { method: "POST", body: { action: "unenroll" } });
                  if (r.ok) void reload();
                  else toast(r.error, { tone: "error" });
                }}
              >
                Leave course
              </Button>
            </>
          ) : (
            <>
              {data.access === "code" && <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 9))} placeholder="Enrolment code" aria-label="Enrolment code" className="h-9 w-44 rounded-control border border-line-strong bg-ink-950 px-3 font-mono text-[13.5px] tracking-[0.2em] text-slate-100 placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-600 focus:border-accent/60 focus:outline-none" />}
              <Button variant="primary" busy={busy} disabledReason={data.access === "code" && code.replace(/[\s-]/g, "").length !== 8 ? "Enter the 8-character code from your faculty" : undefined} onClick={() => void enroll()}>
                Enrol
              </Button>
              <span className="text-[12px] text-slate-500">The course&apos;s faculty see results as totals for the whole course, never with your name.</span>
            </>
          )}
        </div>
      </div>
    );
  };

  if (learning && data?.enrolled)
    return (
      <div className="flex h-screen flex-col bg-ink-950">
        <TopNav />
        <div className="flex items-center gap-3 border-b border-line px-4 py-2.5">
          <button type="button" aria-label="Course overview" onClick={() => setLearning(false)} className="text-slate-500 hover:text-slate-200">
            <ArrowLeft size={16} />
          </button>
          <h1 className="truncate font-display text-[17px] text-medical">{data.course.title}</h1>
        </div>
        <CoursePlayer
          course={data.course}
          mode="student"
          rows={data.progress}
          startLesson={startLesson}
          record={async (lesson, block, question, given) => {
            const r = await call<{ correct: boolean | null; explain?: string | null }>(`/api/courses/${id}`, { method: "POST", body: { action: "progress", lesson, block, question, given } });
            return r.ok ? { ok: true, correct: r.data.correct, explain: r.data.explain ?? null } : { ok: false, error: r.error };
          }}
        />
      </div>
    );

  return (
    <div className="flex h-screen flex-col bg-ink-950">
      <TopNav />
      <main className="thin-scroll flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1080px] px-4 py-8 sm:px-6">
          <Link href="/courses" className="mb-6 inline-flex items-center gap-1 text-[12.5px] text-slate-400 hover:text-slate-100">
            <ArrowLeft size={13} /> Courses
          </Link>
          {body()}
        </div>
      </main>
    </div>
  );
}
