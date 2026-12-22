"use client";

import { PickUp } from "./PickUp";
import { useResearch } from "@/features/research/store";
import { paperTitles, ResearchSummary } from "./ResearchSummary";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, Flame, Lock, RotateCcw } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { Button } from "@/components/ui/Button";
import { EmptyState, ProgressBar, SkeletonText } from "@/components/ui/feedback";
import { CheckDraw, Odometer } from "@/components/ui/motion/numbers";
import { toast } from "@/components/ui/toast";
import { getTopic, type TopicKey } from "@/data/topics";
import { LEVELS as TUTOR_LEVELS } from "@/features/ai-tutor/types";
import { useLearningStore } from "@/features/learning/learningStore";
import { QuizRunner } from "@/features/learning/ui/QuizRunner";
import { CourseWork } from "@/features/courses/ui/CourseWork";
import { useAccount } from "../account";
import {
  achievementsOf,
  analyticsOf,
  dayOf,
  eventTitle,
  INTERVALS,
  MASTERY_RULES,
  masteryOf,
  recentOf,
  recommendationsOf,
  REVISION_RULES,
  revisionQueue,
  STATUS_LABEL,
  streakOf,
  WORLD_LABEL,
  XP_RULES,
  xpOf,
  type MasteryStatus,
} from "../engine";
import { PATHS, pathById, pathProgress, type PathProgress } from "../paths";
import { useProgress } from "../recorder";
import { resumeHref } from "../resume";
import { loadResume, saveResume, useResume } from "../resumeClient";
import { AccountPanel, AvatarMark } from "./AccountPanel";

const STATUS_TONE: Record<MasteryStatus, string> = { "not-enough": "text-slate-500", "needs-work": "text-amber-200", developing: "text-cyan-200", strong: "text-emerald-200" };
const fmtDay = (t: number) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const fmtWhen = (t: number) => {
  const d = dayOf(Date.now()) - dayOf(t);
  return d === 0 ? new Date(t).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }) : d === 1 ? "Yesterday" : fmtDay(t);
};

function Section({ index, title, aside, children, id }: { index: string; title: string; aside?: React.ReactNode; children: React.ReactNode; id: string }) {
  return (
    <section aria-labelledby={id} className="border-t border-line pt-6">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <h2 id={id} className="flex items-baseline gap-3 font-display text-[20px] text-medical">
          <span className="font-mono text-[11px] tracking-[0.18em] text-cyan-200/60">{index}</span>
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Stat({ label, value, note, suffix }: { label: string; value: number; note: string; suffix?: string }) {
  return (
    <div>
      <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-slate-500 sm:text-[10.5px] sm:tracking-[0.16em]">{label}</dt>
      <dd>
        <Odometer value={value} suffix={suffix} className="font-display text-[30px] leading-tight text-medical" />
        <p className="text-[12px] leading-snug text-slate-500">{note}</p>
      </dd>
    </div>
  );
}

function PathRow({ p, open, onToggle }: { p: PathProgress; open: boolean; onToggle: () => void }) {
  return (
    <li className="border-b border-line last:border-b-0">
      <button type="button" aria-expanded={open} onClick={onToggle} className="group flex w-full items-center gap-4 py-3.5 text-left">
        <span className="w-10 shrink-0 font-mono text-[12px] tabular-nums text-slate-500">{Math.round(p.fraction * 100)}%</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14.5px] text-slate-100 group-hover:text-cyan-50">{p.path.title}</span>
          <span className="block text-[12.5px] text-slate-500">{p.done ? "Completed" : p.started ? `Stage ${(p.current ?? 0) + 1} of ${p.stages.length}: ${p.stages[p.current ?? 0].stage.title}` : p.path.summary}</span>
        </span>
        <ProgressBar value={p.fraction * 100} max={100} label={`${p.path.title} progress`} className="hidden w-28 sm:block" />
        <ChevronDown size={15} aria-hidden className={`shrink-0 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="pb-5 pl-14">
          <p className="text-[12.5px] text-slate-400">Objectives</p>
          <ul className="mt-1 list-disc pl-5 text-[13px] leading-relaxed text-slate-300">
            {p.path.objectives.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
          <ol className="mt-4 flex flex-col gap-3">
            {p.stages.map((s, i) => (
              <li key={s.stage.title} className="flex gap-3">
                <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border font-mono text-[10px] ${s.done ? "border-emerald-300/40 text-emerald-200" : i === p.current ? "border-accent/60 text-cyan-100" : "border-line-strong text-slate-500"}`}>
                  {s.done ? <CheckDraw size={11} /> : i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] text-slate-100">{s.stage.title}</p>
                  {s.activities.map((a) => (
                    <div key={a.label} className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px]">
                      <span className={a.done ? "text-emerald-200/80" : "text-slate-400"}>
                        {a.label}
                        {a.need > 1 && ` · ${a.have}/${a.need}`}
                        {a.accuracy !== null && ` · ${Math.round(a.accuracy * 100)}% right`}
                      </span>
                      {!a.done && a.href && (
                        <Link href={a.href} onClick={() => saveResume({ activity: "path", state: { pathId: p.path.id, at: Date.now() } })} className="inline-flex items-center gap-1 text-cyan-200 hover:underline">
                          Go <ArrowRight size={12} aria-hidden />
                        </Link>
                      )}
                      <span className="w-full text-[11.5px] text-slate-600">{a.criterion}</span>
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </li>
  );
}

function Rules({ title, rules }: { title: string; rules: string[] }) {
  return (
    <details className="group border-b border-line py-2.5">
      <summary className="flex cursor-pointer list-none items-center justify-between text-[13px] text-slate-300 hover:text-slate-100">
        {title}
        <ChevronDown size={14} aria-hidden className="transition-transform group-open:rotate-180" />
      </summary>
      <ul className="mt-2 flex flex-col gap-1.5 text-[12.5px] leading-relaxed text-slate-400">
        {rules.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
    </details>
  );
}

export function LearningHome() {
  const ready = useProgress((s) => s.ready);
  const events = useProgress((s) => s.events);
  const savedPapers = useResearch((s) => s.papers);
  const status = useAccount((s) => s.status);
  const profile = useAccount((s) => s.profile);
  const level = useLearningStore((s) => s.level);
  const resume = useResume((s) => s.points);
  const [openPath, setOpenPath] = useState<string | null>(null);
  const [revise, setRevise] = useState<TopicKey | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [now, setNow] = useState(0);

  // ?path= and ?revise= are read once (no Suspense boundary needed).
  useEffect(() => {
    setNow(Date.now());
    const q = new URLSearchParams(window.location.search);
    const path = pathById(q.get("path"));
    if (path) setOpenPath(path.id);
    const topic = getTopic(q.get("revise"));
    if (topic) setRevise(topic.key);
    if (q.get("signin") === "failed") {
      toast("That sign-in link didn't work. It may have expired or been used already; ask for a new one.", { tone: "error" });
      window.history.replaceState(null, "", "/learning");
    }
  }, []);
  useEffect(() => {
    if (status === "signed-in" || status === "signed-out" || status === "unavailable") void loadResume(status === "signed-in");
  }, [status]);

  const view = useMemo(() => {
    const t = now || Date.now();
    return {
      xp: xpOf(events),
      streak: streakOf(events, t),
      mastery: masteryOf(events).sort((a, b) => b.lastAt - a.lastAt),
      queue: revisionQueue(events, t),
      achievements: achievementsOf(events),
      analytics: analyticsOf(events, t),
      recs: recommendationsOf(events, t),
      paths: PATHS.map((p) => pathProgress(p, events)),
      recent: recentOf(events, (e) => paperTitles(e) ?? eventTitle(e), 60),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- saved paper titles feed the history lines
  }, [events, now, savedPapers]);

  const signedIn = status === "signed-in" && profile;
  const levelLabel = TUTOR_LEVELS.find((l) => l.key === (profile?.level ?? level))?.label ?? "";
  const due = view.queue.filter((r) => r.due);
  const tour = resume.tour;
  const maxDay = Math.max(1, ...view.analytics.activity.byDay.map((d) => d.count));

  return (
    <div className="flex h-screen flex-col bg-ink-950">
      <TopNav />
      <main className="thin-scroll flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-[1120px] flex-col gap-10 px-4 py-10 sm:px-6">
          {/* Identity */}
          <header className="grid gap-8 lg:grid-cols-[1fr_340px]">
            <div className="flex items-start gap-5">
              <AvatarMark avatar={profile?.avatar ?? null} size={68} />
              <div className="min-w-0">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-cyan-200/60">Learning record</p>
                <h1 className="mt-1 font-display text-[32px] leading-tight text-medical">{signedIn ? profile.display_name : "Your learning"}</h1>
                <p className="mt-1 text-[13px] text-slate-400">
                  {levelLabel} level · {signedIn ? "saved to your account" : "saved in this browser"}
                  {signedIn && ` · since ${fmtDay(Date.parse(profile.created_at))}`}
                </p>
                {ready && (
                  <dl className="mt-6 grid grid-cols-3 gap-x-4 gap-y-4 sm:max-w-[520px] sm:gap-x-8">
                    <Stat label="XP" value={view.xp} note="from the table below" />
                    <Stat label="Streak" value={view.streak.current} suffix={view.streak.current === 1 ? " day" : " days"} note={`Longest ${view.streak.longest}${view.streak.activeToday ? " · today counted" : ""}`} />
                    <Stat label="Achievements" value={view.achievements.filter((a) => a.earned).length} note={`of ${view.achievements.length}`} />
                  </dl>
                )}
              </div>
            </div>
            <aside aria-label="Account" className="rounded-card border border-line bg-ink-900/40 p-4">
              <AccountPanel />
            </aside>
          </header>

          {!ready ? (
            <SkeletonText rows={6} />
          ) : (
            <>
              {revise && (
                <section aria-label="Revision quiz" className="rounded-card border border-accent/25 bg-ink-900/50 p-5">
                  <QuizRunner key={revise} topic={revise} revision closeLabel="Back to my learning" onClose={() => {
                    setRevise(null);
                    window.history.replaceState(null, "", "/learning");
                  }} />
                </section>
              )}

              {tour && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-line bg-ink-900/40 px-4 py-3">
                  <p className="flex items-center gap-2 text-[13px] text-slate-200">
                    <RotateCcw size={14} aria-hidden className="text-cyan-200" />
                    Pick up where you left off: step {tour.state.step + 1} of a guided tour in {tour.state.world === "immersive" ? "Immersive Mode" : "the Body Explorer"}.
                  </p>
                  <Link href={resumeHref(tour)} className="inline-flex items-center gap-1 text-[13px] text-cyan-200 hover:underline">
                    Resume <ArrowRight size={13} aria-hidden />
                  </Link>
                </div>
              )}

              <PickUp events={events} />

              <div className="grid gap-10 lg:grid-cols-[1fr_340px]">
                <div className="flex min-w-0 flex-col gap-10">
                  <CourseWork render={(title, body) => <Section index="00" title={title} id="hx-courses" aside={<Link href="/courses" className="text-[12px] text-cyan-200 hover:underline">All courses</Link>}>{body}</Section>} />
                  <Section index="01" title="Next for you" id="hx-next">
                    <ol className="flex flex-col">
                      {view.recs.map((r) => (
                        <li key={r.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1 border-b border-line py-3 last:border-b-0">
                          <div className="min-w-[220px] flex-1">
                            <p className="text-[14.5px] text-slate-100">{r.title}</p>
                            <p className="mt-0.5 text-[12.5px] leading-relaxed text-slate-400">
                              <span className="text-slate-500">Why: </span>
                              {r.reason}
                            </p>
                          </div>
                          {r.kind === "revise" && r.topic ? (
                            <Button size="sm" variant="primary" onClick={() => setRevise(r.topic)}>
                              Start review
                            </Button>
                          ) : r.href ? (
                            <Link href={r.href} className="inline-flex h-8 items-center gap-1.5 rounded-control border border-line-strong px-2.5 text-[12px] text-slate-200 hover:border-accent/50">
                              Open <ArrowRight size={12} aria-hidden />
                            </Link>
                          ) : null}
                        </li>
                      ))}
                    </ol>
                  </Section>

                  <Section index="02" title="Learning paths" id="hx-paths">
                    <ul>
                      {view.paths.map((p) => (
                        <PathRow key={p.path.id} p={p} open={openPath === p.path.id} onToggle={() => setOpenPath(openPath === p.path.id ? null : p.path.id)} />
                      ))}
                    </ul>
                  </Section>

                  <Section index="03" title="Understanding" id="hx-mastery" aside={<span className="text-[12px] text-slate-500">From answers only</span>}>
                    {view.mastery.length === 0 ? (
                      <EmptyState title="No answers yet">Understanding is judged only from questions you answer, in the Arena, quizzes, simulations, dissections and the Pathology Lab. Looking around doesn&apos;t count here.</EmptyState>
                    ) : (
                      <table className="w-full text-left text-[13px]">
                        <thead className="text-[11px] uppercase tracking-[0.12em] text-slate-500">
                          <tr>
                            <th className="pb-2 font-normal">Topic</th>
                            <th className="pb-2 font-normal">Answers</th>
                            <th className="pb-2 font-normal">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {view.mastery.slice(0, 12).map((m) => (
                            <tr key={m.topic} className="border-t border-line align-top">
                              <td className="py-2 pr-3 text-slate-100">{m.title}</td>
                              <td className="py-2 pr-3 tabular-nums text-slate-400">
                                {m.right}/{m.answers}
                              </td>
                              <td className="py-2">
                                <span className={STATUS_TONE[m.status]}>{STATUS_LABEL[m.status]}</span>
                                <span className="block text-[11.5px] text-slate-500">{m.reason}</span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </Section>

                  <Section index="04" title="Activity and results" id="hx-analytics">
                    <div className="grid gap-8 sm:grid-cols-2">
                      <div>
                        <h3 className="text-[13px] text-slate-200">What you did</h3>
                        <p className="text-[11.5px] text-slate-500">Activity shows effort, not understanding.</p>
                        <div className="mt-3 flex h-16 items-end gap-[3px]" role="img" aria-label={`Activity over the last 14 days: ${view.analytics.activity.byDay.map((d) => d.count).join(", ")}`}>
                          {view.analytics.activity.byDay.map((d) => (
                            <span key={d.day} title={`${d.count}`} className={`flex-1 rounded-t-[2px] ${d.count ? "bg-accent-strong/70" : "bg-white/[0.05]"}`} style={{ height: `${Math.max(6, (d.count / maxDay) * 100)}%` }} />
                          ))}
                        </div>
                        <p className="mt-1 text-[11px] text-slate-600">Last 14 days</p>
                        <dl className="mt-3 grid grid-cols-2 gap-2 text-[12.5px]">
                          <dt className="text-slate-500">Topics looked at</dt>
                          <dd className="tabular-nums text-slate-200">{view.analytics.activity.structures}</dd>
                          <dt className="text-slate-500">Things finished</dt>
                          <dd className="tabular-nums text-slate-200">{view.analytics.activity.completions}</dd>
                        </dl>
                        <ul className="mt-3 flex flex-col gap-1 text-[12px]">
                          {view.analytics.activity.byWorld.slice(0, 6).map((w) => (
                            <li key={w.world} className="flex justify-between text-slate-400">
                              {WORLD_LABEL[w.world]} <span className="tabular-nums text-slate-300">{w.count}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h3 className="text-[13px] text-slate-200">How you did</h3>
                        <p className="text-[11.5px] text-slate-500">Answers to questions, right on the first try.</p>
                        {view.analytics.assessment.answers === 0 ? (
                          <p className="mt-3 text-[12.5px] text-slate-500">No answers yet.</p>
                        ) : (
                          <>
                            <p className="mt-3 font-display text-[26px] text-medical">
                              {Math.round((view.analytics.assessment.right / view.analytics.assessment.answers) * 100)}%
                              <span className="ml-2 text-[12px] text-slate-500">
                                {view.analytics.assessment.right} of {view.analytics.assessment.answers}
                              </span>
                            </p>
                            <ul className="mt-3 flex flex-col gap-2">
                              {view.analytics.assessment.bySystem.map((s) => (
                                <li key={s.system} className="text-[12.5px]">
                                  <div className="flex justify-between">
                                    <span className="text-slate-300">{s.name}</span>
                                    <span className={STATUS_TONE[s.status]}>
                                      {s.right}/{s.answers}
                                    </span>
                                  </div>
                                  <ProgressBar value={s.right} max={s.answers} label={`${s.name}: ${s.right} of ${s.answers} right`} className="mt-1" />
                                </li>
                              ))}
                            </ul>
                          </>
                        )}
                      </div>
                    </div>
                    <ResearchSummary r={view.analytics.research} />
                  </Section>

                  <Section index="05" title="History" id="hx-history" aside={<span className="text-[12px] text-slate-500">{events.length} recorded</span>}>
                    {view.recent.length === 0 ? (
                      <EmptyState title="Nothing recorded yet">Look at a structure for a few seconds, finish a tour or answer a question. Only what you do is recorded.</EmptyState>
                    ) : (
                      <>
                        <ol className="flex flex-col">
                          {view.recent.slice(0, showAll ? 60 : 8).map((r, i) => (
                            <li key={`${r.at}-${i}`} className="flex items-baseline gap-4 border-b border-line py-2 text-[13px] last:border-b-0">
                              <span className="w-20 shrink-0 font-mono text-[11px] text-slate-500">{fmtWhen(r.at)}</span>
                              <span className="min-w-0 flex-1 text-slate-200">{r.href ? <Link href={r.href} className="hover:text-cyan-100">{r.text}</Link> : r.text}</span>
                              <span className="hidden shrink-0 text-[11.5px] text-slate-600 sm:inline">{WORLD_LABEL[r.world]}</span>
                            </li>
                          ))}
                        </ol>
                        {view.recent.length > 8 && (
                          <Button size="sm" variant="ghost" className="mt-2" onClick={() => setShowAll(!showAll)}>
                            {showAll ? "Show less" : "Show more"}
                          </Button>
                        )}
                      </>
                    )}
                  </Section>
                </div>

                <div className="flex flex-col gap-10">
                  <Section index="06" title="Revision" id="hx-revision" aside={<span className="text-[12px] text-slate-500">{due.length} due</span>}>
                    {view.queue.length === 0 ? (
                      <p className="text-[12.5px] leading-relaxed text-slate-500">Topics join your schedule once you answer questions on them.</p>
                    ) : (
                      <ol className="flex flex-col">
                        {view.queue.slice(0, 8).map((r) => (
                          <li key={r.topic} className="flex items-center justify-between gap-3 border-b border-line py-2 last:border-b-0">
                            <div className="min-w-0">
                              <p className="truncate text-[13px] text-slate-100">{r.title}</p>
                              <p className="text-[11.5px] text-slate-500">
                                {r.due ? (r.overdueDays ? `Due ${r.overdueDays}d ago` : "Due today") : `In ${r.dueDay - dayOf(now || Date.now())}d`} · box {r.box + 1} of {INTERVALS.length} · last {r.lastResult.right}/{r.lastResult.total}
                              </p>
                            </div>
                            {r.due && (
                              <Button size="sm" onClick={() => setRevise(r.topic)}>
                                Review
                              </Button>
                            )}
                          </li>
                        ))}
                      </ol>
                    )}
                  </Section>

                  <Section index="07" title="Achievements" id="hx-achievements">
                    <ul className="flex flex-col gap-3">
                      {view.achievements.map((a) => (
                        <li key={a.id} className="flex gap-3">
                          <span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border ${a.earned ? "border-emerald-300/40 text-emerald-200" : "border-line-strong text-slate-600"}`}>
                            {a.earned ? <CheckDraw size={13} /> : <Lock size={12} aria-hidden />}
                          </span>
                          <div className="min-w-0">
                            <p className={`text-[13.5px] ${a.earned ? "text-slate-100" : "text-slate-400"}`}>
                              {a.title}
                              {a.earned && a.at && <span className="ml-2 text-[11.5px] text-slate-500">{fmtDay(a.at)}</span>}
                            </p>
                            <p className="text-[12px] text-slate-500">{a.criterion}</p>
                            {a.evidence && <p className="text-[11.5px] text-slate-600">{a.evidence}</p>}
                            {!a.earned && a.progress.need > 1 && <ProgressBar value={a.progress.have} max={a.progress.need} label={`${a.title}: ${a.progress.have} of ${a.progress.need}`} className="mt-1.5 w-32" />}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </Section>

                  <Section index="08" title="How it's worked out" id="hx-rules">
                    <Rules title="How XP works" rules={[...XP_RULES.map((r) => `${r.xp} XP: ${r.note}.`), "The Challenge Arena also keeps its own Arena XP, a game score with bonuses for difficulty and streaks. It is not added here, so the two totals differ."]} />
                    <Rules title="How understanding is judged" rules={MASTERY_RULES} />
                    <Rules title="How revision is scheduled" rules={REVISION_RULES} />
                    <Rules
                      title="Streaks"
                      rules={["A day counts when you record any learning activity (asking the tutor alone does not).", "A streak stays alive until the end of the day after your last active day."]}
                    />
                    <p className="mt-3 flex items-center gap-1.5 text-[11.5px] text-slate-600">
                      <Flame size={11} aria-hidden /> Everything here is computed from your recorded activity. Nothing is estimated.
                    </p>
                  </Section>
                </div>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
