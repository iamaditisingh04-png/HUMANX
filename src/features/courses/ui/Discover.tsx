"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, GraduationCap, Library } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { EmptyState, ErrorNotice, SkeletonText, AccountsOff } from "@/components/ui/feedback";
import { SYSTEMS } from "@/data/systems";
import { useAccount } from "@/features/progress/account";
import { AccountPanel } from "@/features/progress/ui/AccountPanel";
import type { SystemId } from "@/types/anatomy";
import { useJson, type StaffRole } from "../client";

interface Card {
  id: string;
  title: string;
  summary: string;
  objectives: string[];
  systems: SystemId[];
  lessons: number;
  minutes: number;
  access: "open" | "code";
  enrolled: boolean;
}

const systemName = (id: SystemId) => SYSTEMS.find((s) => s.id === id)?.name ?? id;
export const duration = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`);

export function Discover() {
  const status = useAccount((s) => s.status);
  const profileLoaded = useAccount((s) => s.profileLoaded);
  const signedIn = status === "signed-in";
  const list = useJson<{ courses: Card[] }>(signedIn ? "/api/courses" : null);
  const staff = useJson<{ roles: StaffRole[] }>(signedIn && profileLoaded ? "/api/studio/me" : null);
  const [system, setSystem] = useState<SystemId | "all">("all");
  const [query, setQuery] = useState("");
  const courses = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (list.data?.courses ?? []).filter((c) => (system === "all" || c.systems.includes(system)) && (!q || `${c.title} ${c.summary}`.toLowerCase().includes(q)));
  }, [list.data, system, query]);
  const present = [...new Set((list.data?.courses ?? []).flatMap((c) => c.systems))];
  const mine = courses.filter((c) => c.enrolled);
  const others = courses.filter((c) => !c.enrolled);

  return (
    <div className="flex h-screen flex-col bg-ink-950">
      <TopNav />
      <main className="thin-scroll flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-[1080px] flex-col gap-8 px-4 py-10 sm:px-6">
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-cyan-200/60">Courses</p>
              <h1 className="mt-1 font-display text-[32px] leading-tight text-medical">Courses from your faculty</h1>
              <p className="mt-2 max-w-[620px] text-[13.5px] leading-relaxed text-slate-400">Structured courses built by educators on the HUMANX 3D body, the Living Human, the Dissection and Pathology Labs and the Challenge Arena. Your progress counts towards My learning.</p>
            </div>
            {staff.data?.roles.length ? (
              <Link href="/studio" className="inline-flex items-center gap-1.5 rounded-control border border-line px-3 py-2 text-[13px] text-slate-200 hover:border-accent/50">
                <GraduationCap size={14} /> Faculty Studio
              </Link>
            ) : null}
          </header>

          {status === "unavailable" ? (
            <AccountsOff icon={Library} title="Courses need accounts" why="Faculty publish courses and each student enrols, so everyone signs in." />
          ) : status === "loading" ? (
            <SkeletonText rows={4} />
          ) : !signedIn ? (
            <div className="max-w-[420px] rounded-card border border-line bg-ink-900/40 p-4">
              <p className="mb-3 text-[13.5px] text-slate-200">Sign in to see courses and enrol.</p>
              <AccountPanel />
            </div>
          ) : list.error ? (
            <ErrorNotice what={list.error} fix="Check your connection and try again." onRetry={() => void list.reload()} />
          ) : !list.data ? (
            <SkeletonText rows={4} />
          ) : list.data.courses.length === 0 ? (
            <EmptyState icon={Library} title="No courses published yet">
              When faculty publish a course it appears here. Until then, My learning has learning paths built from HUMANX content.
            </EmptyState>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search courses" aria-label="Search courses" className="h-9 w-64 rounded-control border border-line-strong bg-ink-950 px-3 text-[13.5px] text-slate-100 placeholder:text-slate-600 focus:border-accent/60 focus:outline-none" />
                {(["all", ...present] as const).map((s) => (
                  <button key={s} type="button" aria-pressed={system === s} onClick={() => setSystem(s)} className={`rounded-full border px-2.5 py-1 text-[12px] ${system === s ? "border-accent/50 bg-accent-soft text-cyan-50" : "border-line text-slate-400 hover:text-slate-200"}`}>
                    {s === "all" ? "All systems" : systemName(s)}
                  </button>
                ))}
              </div>
              {courses.length === 0 && <p className="text-[13px] text-slate-500">No course matches.</p>}
              {mine.length > 0 && <Grid title="Enrolled" courses={mine} />}
              {others.length > 0 && <Grid title={mine.length ? "More courses" : "Available"} courses={others} />}
            </>
          )}
        </div>
      </main>
    </div>
  );
}

function Grid({ title, courses }: { title: string; courses: Card[] }) {
  return (
    <section>
      <h2 className="mb-3 font-display text-[20px] text-medical">{title}</h2>
      <ul className="grid gap-4 md:grid-cols-2">
        {courses.map((c) => (
          <li key={c.id}>
            <Link href={`/courses/${c.id}`} className="group flex h-full flex-col rounded-card border border-line p-5 transition-colors hover:border-accent/40">
              <p className="text-[11.5px] text-slate-500">
                {c.systems.map(systemName).join(" · ") || "General anatomy"} · {c.lessons} lesson{c.lessons === 1 ? "" : "s"} · about {duration(c.minutes)}
              </p>
              <h3 className="mt-1 font-display text-[20px] leading-snug text-slate-100 group-hover:text-cyan-50">{c.title}</h3>
              <p className="mt-2 line-clamp-3 text-[13px] leading-relaxed text-slate-400">{c.summary}</p>
              {c.objectives.length > 0 && (
                <ul className="mt-3 list-disc pl-4 text-[12.5px] leading-relaxed text-slate-400">
                  {c.objectives.slice(0, 3).map((o) => (
                    <li key={o}>{o}</li>
                  ))}
                </ul>
              )}
              <span className="mt-auto flex items-center justify-between pt-4 text-[12.5px]">
                <span className={c.enrolled ? "text-emerald-200" : "text-slate-500"}>{c.enrolled ? "Enrolled" : c.access === "code" ? "Enrolment code needed" : "Open to enrol"}</span>
                <ArrowRight size={14} className="text-slate-500 group-hover:text-cyan-200" aria-hidden />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
