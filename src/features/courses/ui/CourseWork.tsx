"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAccount } from "@/features/progress/account";
import { useJson } from "../client";
import { ASSIGNMENT_LABEL, type AssignmentStatus } from "../model";

interface Mine {
  courses: { id: string; title: string; lessons: number; completed: number; started: boolean; next: string | null }[];
  assignments: { id: string; course_id: string; lesson_id: string | null; title: string; description: string; due_at: string | null; courseTitle: string; lessonTitle: string | null; status: AssignmentStatus }[];
}

const TONE: Record<AssignmentStatus, string> = { done: "text-emerald-200", overdue: "text-red-200", "in-progress": "text-cyan-200", "not-started": "text-slate-400", unavailable: "text-slate-500" };

/**
 * Assigned work and enrolled courses on My learning. Statuses are worked out on the server from the
 * student's own stored records; nothing shows when they have no courses.
 */
export function CourseWork({ render }: { render: (title: string, body: React.ReactNode) => React.ReactNode }) {
  const signedIn = useAccount((s) => s.status === "signed-in");
  const { data, error } = useJson<Mine>(signedIn ? "/api/courses/mine" : null);
  if (!signedIn || error || !data || (!data.courses.length && !data.assignments.length)) return null;
  const open = data.assignments.filter((a) => a.status !== "done" && a.status !== "unavailable");
  const done = data.assignments.filter((a) => a.status === "done");
  return (
    <>
      {render(
        "Courses and assigned work",
        <div className="flex flex-col gap-6">
          {data.assignments.length > 0 && (
            <ul>
              {[...open, ...done].map((a) => (
                <li key={a.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1 border-b border-line py-3 last:border-b-0">
                  <div className="min-w-[220px] flex-1">
                    <p className="text-[14.5px] text-slate-100">{a.title}</p>
                    <p className="mt-0.5 text-[12.5px] text-slate-400">
                      {a.courseTitle}
                      {a.lessonTitle && ` · ${a.lessonTitle}`}
                      {a.due_at && ` · due ${new Date(a.due_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}`}
                    </p>
                    {a.description && <p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">{a.description}</p>}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-[12.5px] ${TONE[a.status]}`}>{ASSIGNMENT_LABEL[a.status]}</span>
                    {a.status !== "done" && a.status !== "unavailable" && (
                      <Link href={`/courses/${a.course_id}${a.lesson_id ? `?lesson=${a.lesson_id}` : ""}`} className="inline-flex h-8 items-center gap-1.5 rounded-control border border-line-strong px-2.5 text-[12px] text-slate-200 hover:border-accent/50">
                        Open <ArrowRight size={12} aria-hidden />
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {data.courses.length > 0 && (
            <ul className="grid gap-3 sm:grid-cols-2">
              {data.courses.map((c) => (
                <li key={c.id}>
                  <Link href={`/courses/${c.id}${c.next ? `?lesson=${c.next}` : ""}`} className="group block rounded-card border border-line p-4 hover:border-accent/40">
                    <p className="text-[14px] text-slate-100 group-hover:text-cyan-50">{c.title}</p>
                    <p className="mt-1 text-[12px] text-slate-500">
                      {c.completed} of {c.lessons} lessons complete{!c.started && " · not started"}
                    </p>
                    <div className="mt-2 h-1 rounded-full bg-white/[0.06]">
                      <div className="h-full rounded-full bg-accent" style={{ width: `${c.lessons ? (c.completed / c.lessons) * 100 : 0}%` }} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>,
      )}
    </>
  );
}
