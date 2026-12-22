"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowLeft, ArrowUp, Eye, Plus, Presentation, Trash2 } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { Button } from "@/components/ui/Button";
import { confirmAction } from "@/components/ui/confirm";
import { ErrorNotice, SkeletonText } from "@/components/ui/feedback";
import { Pills } from "@/components/ui/Pills";
import { toast } from "@/components/ui/toast";
import { SYSTEMS } from "@/data/systems";
import { formatCode } from "@/features/classroom/model";
import { PATHS } from "@/features/progress/paths";
import { call } from "../client";
import { ASSIGNMENT_LABEL, BLOCK_LABEL, blockTitle, LIMITS, lessonsOf, newId, publishProblems, type Assignment, type AssignmentStatus, type Block, type BlockType, type Course, type CourseAnalytics, type Lesson, type Rate } from "../model";
import { BlockEditor, Field, ListField, newBlock } from "./BlockEditors";
import { CoursePlayer } from "./CoursePlayer";
import { field } from "./Studio";

interface Loaded {
  course: Course;
  version: number;
  code: string | null;
  access: "open" | "code";
  status: "draft" | "published";
  publishedAt: string | null;
  mine: boolean;
}
type Tab = "build" | "preview" | "assign" | "results" | "teach";
type Selection = { kind: "course" } | { kind: "module"; id: string } | { kind: "lesson"; id: string };

const move = <T,>(list: T[], i: number, d: -1 | 1) => {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const out = [...list];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
};
const area = "w-full rounded-control border border-line-strong bg-ink-950 px-3 py-2 text-[13.5px] leading-relaxed text-slate-100 placeholder:text-slate-600 focus:border-accent/60 focus:outline-none";

function IconButton({ label, onClick, icon: Icon, disabled }: { label: string; onClick: () => void; icon: typeof ArrowUp; disabled?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className="grid h-6 w-6 place-items-center rounded-control text-slate-500 hover:bg-white/[0.06] hover:text-slate-100 disabled:opacity-30">
      <Icon size={12} />
    </button>
  );
}

// ---------------------------------------------------------------- editors

function CourseDetails({ course, set, access, setAccess, code, published }: { course: Course; set: (c: Course) => void; access: "open" | "code"; setAccess: (a: "open" | "code") => void; code: string | null; published: boolean }) {
  return (
    <div className="flex max-w-[720px] flex-col gap-5">
      <Field label="Title">
        <input value={course.title} maxLength={100} onChange={(e) => set({ ...course, title: e.target.value })} className={field} />
      </Field>
      <Field label="Description">
        <textarea value={course.summary} maxLength={1200} rows={4} onChange={(e) => set({ ...course, summary: e.target.value })} className={area} />
      </Field>
      <ListField label="Learning objectives" values={course.objectives} max={LIMITS.objectives} maxLength={200} placeholder="Add an objective" onChange={(objectives) => set({ ...course, objectives })} />
      <fieldset>
        <legend className="mb-1.5 text-[12.5px] text-slate-300">Anatomical systems</legend>
        <div className="flex flex-wrap gap-1.5">
          {SYSTEMS.map((s) => {
            const on = course.systems.includes(s.id);
            return (
              <button key={s.id} type="button" aria-pressed={on} onClick={() => set({ ...course, systems: on ? course.systems.filter((x) => x !== s.id) : [...course.systems, s.id] })} className={`rounded-full border px-2.5 py-1 text-[12px] ${on ? "border-accent/50 bg-accent-soft text-cyan-50" : "border-line text-slate-400 hover:text-slate-200"}`}>
                {s.name}
              </button>
            );
          })}
        </div>
      </fieldset>
      <Field label="Builds on the learning path" hint="Shown to students so the course connects to their own My learning path.">
        <select value={course.path ?? ""} onChange={(e) => set({ ...course, path: e.target.value || null })} className={field}>
          <option value="">None</option>
          {PATHS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
      </Field>
      <fieldset>
        <legend className="mb-1.5 text-[12.5px] text-slate-300">Who can enrol</legend>
        <div className="flex flex-col gap-1.5 text-[13px] text-slate-300">
          <label className="flex items-center gap-2">
            <input type="radio" checked={access === "open"} onChange={() => setAccess("open")} className="accent-cyan-400" /> Any signed-in student, from the course list
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" checked={access === "code"} onChange={() => setAccess("code")} className="accent-cyan-400" /> Only students who have the enrolment code
          </label>
        </div>
        {access === "code" && <p className="mt-2 text-[12.5px] text-slate-400">{published && code ? <>Enrolment code: <span className="font-mono tracking-[0.2em] text-slate-100">{formatCode(code)}</span></> : "The code is created when you publish."}</p>}
      </fieldset>
    </div>
  );
}

function LessonEditor({ lesson, course, set }: { lesson: Lesson; course: Course; set: (l: Lesson) => void }) {
  const earlier = lessonsOf(course).slice(0, lessonsOf(course).findIndex((l) => l.id === lesson.id));
  const [open, setOpen] = useState<string | null>(null);
  const addBlock = (type: BlockType) => {
    const b = newBlock(type);
    set({ ...lesson, blocks: [...lesson.blocks, b] });
    setOpen(b.id);
  };
  const setBlock = (b: Block) => set({ ...lesson, blocks: lesson.blocks.map((x) => (x.id === b.id ? b : x)) });
  return (
    <div className="flex max-w-[820px] flex-col gap-5">
      <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
        <Field label="Lesson title">
          <input value={lesson.title} maxLength={100} onChange={(e) => set({ ...lesson, title: e.target.value })} className={field} />
        </Field>
        <Field label="Minutes (estimate)">
          <input type="number" min={1} max={240} value={lesson.minutes} onChange={(e) => set({ ...lesson, minutes: Math.max(1, Math.min(240, Math.round(Number(e.target.value) || 1))) })} className={field} />
        </Field>
      </div>
      <Field label="Summary">
        <textarea value={lesson.summary} maxLength={600} rows={2} onChange={(e) => set({ ...lesson, summary: e.target.value })} className={area} />
      </Field>
      <ListField label="Lesson objectives" values={lesson.objectives} max={LIMITS.objectives} maxLength={200} placeholder="Add an objective" onChange={(objectives) => set({ ...lesson, objectives })} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Complete when">
          <select value={lesson.completion} onChange={(e) => set({ ...lesson, completion: e.target.value as Lesson["completion"] })} className={field}>
            <option value="visit">Every block is finished</option>
            <option value="pass">Every block is finished and every check passed</option>
          </select>
        </Field>
        <fieldset>
          <legend className="mb-1.5 text-[12.5px] text-slate-300">Requires first</legend>
          {earlier.length === 0 ? (
            <p className="text-[12px] text-slate-500">Only earlier lessons can be required.</p>
          ) : (
            <div className="thin-scroll flex max-h-28 flex-col gap-1 overflow-y-auto">
              {earlier.map((l) => (
                <label key={l.id} className="flex items-center gap-2 text-[12.5px] text-slate-300">
                  <input type="checkbox" checked={lesson.prerequisites.includes(l.id)} onChange={(e) => set({ ...lesson, prerequisites: e.target.checked ? [...lesson.prerequisites, l.id] : lesson.prerequisites.filter((p) => p !== l.id) })} className="accent-cyan-400" />
                  {l.title || "Untitled lesson"}
                </label>
              ))}
            </div>
          )}
        </fieldset>
      </div>

      <section aria-label="Blocks" className="border-t border-line pt-5">
        <h3 className="mb-3 font-display text-[18px] text-medical">Blocks</h3>
        {lesson.blocks.length === 0 && <p className="mb-3 text-[12.5px] text-slate-500">A lesson is a sequence of blocks. Each one opens content HUMANX already has.</p>}
        <ol className="flex flex-col gap-2">
          {lesson.blocks.map((b, i) => (
            <li key={b.id} className={`rounded-card border ${open === b.id ? "border-accent/40" : "border-line"}`}>
              <div className="flex items-center gap-2 px-3 py-2">
                <button type="button" aria-expanded={open === b.id} onClick={() => setOpen(open === b.id ? null : b.id)} className="min-w-0 flex-1 text-left">
                  <span className="text-[11px] uppercase tracking-[0.12em] text-slate-500">
                    {i + 1} · {BLOCK_LABEL[b.type]}
                  </span>
                  <span className="block truncate text-[13.5px] text-slate-100">{blockTitle(b)}</span>
                </button>
                <IconButton label="Move up" icon={ArrowUp} disabled={i === 0} onClick={() => set({ ...lesson, blocks: move(lesson.blocks, i, -1) })} />
                <IconButton label="Move down" icon={ArrowDown} disabled={i === lesson.blocks.length - 1} onClick={() => set({ ...lesson, blocks: move(lesson.blocks, i, 1) })} />
                <IconButton
                  label="Remove block"
                  icon={Trash2}
                  onClick={async () => {
                    if (await confirmAction({ title: "Remove this block?", body: "It is removed from the draft. Students only see it go once you publish again.", confirm: "Remove" })) set({ ...lesson, blocks: lesson.blocks.filter((x) => x.id !== b.id) });
                  }}
                />
              </div>
              {open === b.id && (
                <div className="border-t border-line p-4">
                  <BlockEditor block={b} onChange={setBlock} objectives={course.objectives} systems={course.systems} />
                </div>
              )}
            </li>
          ))}
        </ol>
        {lesson.blocks.length < LIMITS.blocks && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {(Object.keys(BLOCK_LABEL) as BlockType[]).map((t) => (
              <Button key={t} size="sm" icon={Plus} onClick={() => addBlock(t)}>
                {BLOCK_LABEL[t]}
              </Button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------- other tabs

const rateText = (r: Rate) => (r.kind === "none" ? "No data" : r.kind === "insufficient" ? `Not enough data (${r.n})` : `${Math.round(r.value * 100)}% of ${r.n}`);

function Results({ id }: { id: string }) {
  const [data, setData] = useState<{ published: boolean; analytics?: CourseAnalytics; assignmentCounts?: { id: string; counts: Partial<Record<AssignmentStatus, number>> }[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setError(null);
    const r = await call<NonNullable<typeof data>>(`/api/studio/courses/${id}/analytics`);
    if (r.ok) setData(r.data);
    else setError(r.error);
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);
  if (error) return <ErrorNotice what={error} fix="Try again." onRetry={() => void load()} />;
  if (!data) return <SkeletonText rows={4} />;
  if (!data.published || !data.analytics) return <p className="text-[13px] text-slate-500">Results appear once the course is published and students enrol.</p>;
  const a = data.analytics;
  return (
    <div className="flex max-w-[900px] flex-col gap-8">
      <p className="text-[12.5px] leading-relaxed text-slate-500">
        Totals only: no student is named or identifiable here. Rates need answers from at least 3 students. “No data” means nobody has answered yet; 0% means students answered and none were right. Question rates use each student’s first try. Blocks in other worlds are marked done by the students themselves.
      </p>
      <dl className="flex flex-wrap gap-10">
        <div>
          <dt className="text-[11px] uppercase tracking-[0.12em] text-slate-500">Enrolled</dt>
          <dd className="font-display text-[26px] tabular-nums text-slate-100">{a.enrolled}</dd>
        </div>
        <div>
          <dt className="text-[11px] uppercase tracking-[0.12em] text-slate-500">Started</dt>
          <dd className="font-display text-[26px] tabular-nums text-slate-100">{a.started}</dd>
        </div>
        <div>
          <dt className="text-[11px] uppercase tracking-[0.12em] text-slate-500">Completed the course</dt>
          <dd className="font-display text-[26px] tabular-nums text-slate-100">{rateText(a.courseCompletion)}</dd>
        </div>
      </dl>
      <section>
        <h3 className="mb-2 font-display text-[18px] text-medical">Lessons</h3>
        <table className="w-full text-left text-[13px]">
          <thead className="text-[11.5px] text-slate-500">
            <tr>
              <th className="py-1.5 font-normal">Lesson</th>
              <th className="py-1.5 font-normal">Started</th>
              <th className="py-1.5 font-normal">Completed</th>
            </tr>
          </thead>
          <tbody>
            {a.lessons.map((l) => (
              <tr key={l.id} className="border-t border-line">
                <td className="py-2 text-slate-200">{l.title || "Untitled lesson"}</td>
                <td className="py-2 tabular-nums text-slate-400">{l.reached}</td>
                <td className="py-2 tabular-nums text-slate-300">{rateText(l.completion)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section>
        <h3 className="mb-2 font-display text-[18px] text-medical">Most often missed</h3>
        {a.missed.length === 0 ? (
          <p className="text-[13px] text-slate-500">{a.questions.some((q) => q.firstTry.kind === "rate") ? "Every question with enough answers was answered right first time." : "Not enough answers yet."}</p>
        ) : (
          <ol className="flex flex-col gap-1.5 text-[13px]">
            {a.missed.map((q) => (
              <li key={q.text} className="flex justify-between gap-4 border-b border-line py-1.5">
                <span className="text-slate-200">{q.text}</span>
                <span className="shrink-0 tabular-nums text-slate-400">right first try: {rateText(q.firstTry)}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
      <section>
        <h3 className="mb-2 font-display text-[18px] text-medical">Objectives</h3>
        {a.objectives.length === 0 ? (
          <p className="text-[13px] text-slate-500">The course has no objectives. Add them under Course details and link knowledge checks to them.</p>
        ) : (
          <ul className="flex flex-col gap-1.5 text-[13px]">
            {a.objectives.map((o) => (
              <li key={o.text} className="flex justify-between gap-4 border-b border-line py-1.5">
                <span className="text-slate-200">{o.text}</span>
                <span className="shrink-0 tabular-nums text-slate-400">{o.questions === 0 ? "No check linked" : `right first try: ${rateText(o.firstTry)}`}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      {data.assignmentCounts && data.assignmentCounts.length > 0 && (
        <p className="text-[12.5px] text-slate-500">Assignment progress is shown on the Assign tab.</p>
      )}
    </div>
  );
}

function Assign({ id, course, published }: { id: string; course: Course; published: boolean }) {
  const [list, setList] = useState<Assignment[] | null>(null);
  const [counts, setCounts] = useState<Record<string, Partial<Record<AssignmentStatus, number>>>>({});
  const [form, setForm] = useState({ title: "", description: "", lesson: "", due: "", requirement: "complete" as "complete" | "pass" });
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const [a, s] = await Promise.all([call<{ assignments: Assignment[] }>(`/api/studio/courses/${id}/assignments`), call<{ assignmentCounts?: { id: string; counts: Partial<Record<AssignmentStatus, number>> }[] }>(`/api/studio/courses/${id}/analytics`)]);
    if (a.ok) setList(a.data.assignments);
    else toast(a.error, { tone: "error" });
    if (s.ok) setCounts(Object.fromEntries((s.data.assignmentCounts ?? []).map((x) => [x.id, x.counts])));
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);
  if (!published) return <p className="text-[13px] text-slate-500">Publish the course to assign it. Assignments go to every student enrolled in the course.</p>;
  const lessons = lessonsOf(course);
  return (
    <div className="grid max-w-[1000px] gap-10 lg:grid-cols-[1fr_1fr]">
      <form
        className="flex flex-col gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const r = await call(`/api/studio/courses/${id}/assignments`, { method: "POST", body: { ...form, due: form.due ? new Date(form.due).toISOString() : "" } });
          setBusy(false);
          if (!r.ok) return toast(r.error, { tone: "error" });
          setForm({ title: "", description: "", lesson: "", due: "", requirement: "complete" });
          toast("Assigned to everyone enrolled");
          void load();
        }}
      >
        <h3 className="font-display text-[18px] text-medical">New assignment</h3>
        <Field label="Title">
          <input value={form.title} maxLength={100} onChange={(e) => setForm({ ...form, title: e.target.value })} className={field} />
        </Field>
        <Field label="Description">
          <textarea value={form.description} maxLength={600} rows={3} onChange={(e) => setForm({ ...form, description: e.target.value })} className={area} />
        </Field>
        <Field label="What to do">
          <select value={form.lesson} onChange={(e) => setForm({ ...form, lesson: e.target.value })} className={field}>
            <option value="">The whole course</option>
            {lessons.map((l) => (
              <option key={l.id} value={l.id}>
                Lesson: {l.title || "Untitled"}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Due (optional)">
            <input type="datetime-local" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} className={field} />
          </Field>
          <Field label="Done when">
            <select value={form.requirement} onChange={(e) => setForm({ ...form, requirement: e.target.value as "complete" | "pass" })} className={field}>
              <option value="complete">Lessons completed</option>
              <option value="pass">Every check passed</option>
            </select>
          </Field>
        </div>
        <Button type="submit" variant="primary" busy={busy} disabledReason={form.title.trim().length >= 3 ? undefined : "Give it a title"} className="self-start">
          Assign
        </Button>
        <p className="text-[11.5px] text-slate-500">The assignment refers to the published version. Students see it on My learning, with a status worked out from what they have done.</p>
      </form>
      <section>
        <h3 className="mb-3 font-display text-[18px] text-medical">Assigned</h3>
        {list === null ? (
          <SkeletonText rows={2} />
        ) : list.length === 0 ? (
          <p className="text-[13px] text-slate-500">Nothing assigned yet.</p>
        ) : (
          <ul>
            {list.map((a) => {
              const c = counts[a.id] ?? {};
              const total = Object.values(c).reduce((n, v) => n + (v ?? 0), 0);
              return (
                <li key={a.id} className="border-b border-line py-3 last:border-b-0">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[14px] text-slate-100">{a.title}</p>
                      <p className="text-[12px] text-slate-500">
                        {a.lesson_id ? `Lesson: ${lessons.find((l) => l.id === a.lesson_id)?.title ?? "no longer in the course"}` : "Whole course"}
                        {a.due_at && ` · due ${new Date(a.due_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${a.title}`}
                      className="text-slate-500 hover:text-red-200"
                      onClick={async () => {
                        if (!(await confirmAction({ title: "Remove this assignment?", body: "Students stop seeing it. Their progress in the course is kept.", confirm: "Remove" }))) return;
                        const r = await call(`/api/studio/courses/${id}/assignments?assignment=${a.id}`, { method: "DELETE" });
                        if (r.ok) void load();
                        else toast(r.error, { tone: "error" });
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <p className="mt-1 text-[12px] text-slate-400">
                    {total === 0 ? "No students enrolled yet." : (Object.keys(ASSIGNMENT_LABEL) as AssignmentStatus[]).filter((k) => c[k]).map((k) => `${ASSIGNMENT_LABEL[k]}: ${c[k]}`).join(" · ")}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function Teach({ id, course, published }: { id: string; course: Course; published: boolean }) {
  const router = useRouter();
  const lessons = lessonsOf(course);
  const [lesson, setLesson] = useState(lessons[0]?.id ?? "");
  const [hours, setHours] = useState(1);
  const [busy, setBusy] = useState(false);
  if (!published) return <p className="text-[13px] text-slate-500">Publish the course to teach it in a live classroom session.</p>;
  return (
    <div className="flex max-w-[560px] flex-col gap-4">
      <p className="text-[13px] leading-relaxed text-slate-300">
        Start a classroom session for one lesson of the published course. You are the host: students join with the session code. From the session&apos;s panel you can step through the lesson&apos;s 3D structures for everyone and launch its knowledge-check questions that come from the Challenge Arena.
      </p>
      <Field label="Lesson">
        <select value={lesson} onChange={(e) => setLesson(e.target.value)} className={field}>
          {lessons.map((l) => (
            <option key={l.id} value={l.id}>
              {l.title || "Untitled lesson"}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Open for">
        <select value={hours} onChange={(e) => setHours(Number(e.target.value))} className={field}>
          {[1, 2, 3, 4, 8].map((h) => (
            <option key={h} value={h}>
              {h} hour{h > 1 ? "s" : ""}
            </option>
          ))}
        </select>
      </Field>
      <Button
        variant="primary"
        icon={Presentation}
        busy={busy}
        disabledReason={lesson ? undefined : "Pick a lesson"}
        className="self-start"
        onClick={async () => {
          setBusy(true);
          const r = await call<{ room: { id: string } }>(`/api/studio/courses/${id}/classroom`, { method: "POST", body: { lesson, hours } });
          setBusy(false);
          if (r.ok) router.push(`/classroom/${r.data.room.id}`);
          else toast(r.error, { tone: "error" });
        }}
      >
        Start classroom session
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------- builder

export function CourseBuilder({ id }: { id: string }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [course, setCourse] = useState<Course | null>(null);
  const [access, setAccess] = useState<"open" | "code">("open");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState<"save" | "publish" | null>(null);
  const [tab, setTab] = useState<Tab>("build");
  const [sel, setSel] = useState<Selection>({ kind: "course" });

  const load = useCallback(async () => {
    setError(null);
    const r = await call<Loaded>(`/api/studio/courses/${id}`);
    if (!r.ok) return setError(r.error);
    setLoaded(r.data);
    setCourse(r.data.course);
    setAccess(r.data.access);
    setSaved(JSON.stringify([r.data.course, r.data.access]));
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);

  const dirty = !!course && JSON.stringify([course, access]) !== saved;
  const problems = useMemo(() => (course ? publishProblems(course) : []), [course]);

  const save = useCallback(async (): Promise<number | null> => {
    if (!course || !loaded) return null;
    setBusy("save");
    const snapshot = JSON.stringify([course, access]);
    const r = await call<{ version: number; course: Course }>(`/api/studio/courses/${id}`, { method: "PUT", body: { version: loaded.version, course, access } });
    setBusy(null);
    if (!r.ok) {
      if (r.status === 409) toast("Someone else saved this course meanwhile. Reload to see their version before saving.", { tone: "error" });
      else toast(r.error, { tone: "error" });
      return null;
    }
    setLoaded({ ...loaded, version: r.data.version, access });
    // Keep anything typed while saving; otherwise show the cleaned-up version the server stored.
    setCourse((now) => (JSON.stringify([now, access]) === snapshot ? r.data.course : now));
    setSaved(JSON.stringify([r.data.course, access]));
    return r.data.version;
  }, [course, access, loaded, id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        if (dirty) void save();
      }
    };
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onLeave);
    };
  }, [dirty, save]);

  if (error)
    return (
      <Shell>
        <div className="mx-auto max-w-[520px] p-8">
          <ErrorNotice what={error} fix="Only the course's author and institution administrators can open it.">
            <Link href="/studio" className="mt-2 inline-block text-[12.5px] text-cyan-200 hover:underline">
              Back to the studio
            </Link>
          </ErrorNotice>
        </div>
      </Shell>
    );
  if (!loaded || !course)
    return (
      <Shell>
        <div className="p-8">
          <SkeletonText rows={5} />
        </div>
      </Shell>
    );

  const published = loaded.status === "published";
  const setLesson = (l: Lesson) => setCourse({ ...course, modules: course.modules.map((m) => ({ ...m, lessons: m.lessons.map((x) => (x.id === l.id ? l : x)) })) });
  const lesson = sel.kind === "lesson" ? lessonsOf(course).find((l) => l.id === sel.id) : null;
  const mod = sel.kind === "module" ? course.modules.find((m) => m.id === sel.id) : null;

  const publish = async (on: boolean) => {
    if (on) {
      if (problems.length) return toast(problems[0], { tone: "error" });
      if (!(await confirmAction({ title: published ? "Publish your changes?" : "Publish this course?", body: published ? "Students will see the new version straight away. Their progress on lessons and blocks that still exist is kept." : "Signed-in students will be able to find it under Courses and enrol.", confirm: "Publish", tone: "go" }))) return;
    } else if (!(await confirmAction({ title: "Unpublish this course?", body: "Students can no longer open it or enrol. Their records are kept and come back if you publish again.", confirm: "Unpublish" }))) return;
    let version = loaded.version;
    if (on && dirty) {
      const v = await save();
      if (v === null) return;
      version = v;
    }
    setBusy("publish");
    const r = await call<{ version?: number }>(`/api/studio/courses/${id}`, { method: "POST", body: { action: on ? "publish" : "unpublish", version } });
    setBusy(null);
    if (!r.ok) return toast(((r.data.problems as string[] | undefined)?.[0] ?? r.error) as string, { tone: "error" });
    toast(on ? "Published" : "Unpublished");
    void load();
  };

  return (
    <Shell>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/studio" aria-label="Back to the studio" className="text-slate-500 hover:text-slate-200">
            <ArrowLeft size={16} />
          </Link>
          <h1 className="truncate font-display text-[18px] text-medical">{course.title || "Untitled course"}</h1>
          <span className={`rounded-full border px-2 py-0.5 text-[11.5px] ${published ? "border-emerald-400/30 text-emerald-200" : "border-line-strong text-slate-400"}`}>{published ? "Published" : "Draft"}</span>
          <span className="text-[12px] text-slate-500">{busy === "save" ? "Saving…" : dirty ? "Unsaved changes" : "Saved"}</span>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" busy={busy === "save"} disabledReason={dirty ? undefined : "Nothing to save"} onClick={() => void save()}>
            Save draft
          </Button>
          {published && (
            <Button size="sm" variant="ghost" busy={busy === "publish"} onClick={() => void publish(false)}>
              Unpublish
            </Button>
          )}
          <Button size="sm" variant="primary" busy={busy === "publish"} disabledReason={problems.length ? problems[0] : undefined} onClick={() => void publish(true)}>
            {published ? "Publish changes" : "Publish"}
          </Button>
        </div>
      </div>
      <div className="border-b border-line px-4 py-2">
        <Pills
          kind="tabs"
          label="Course sections"
          panelId="hx-course-panel"
          value={tab}
          onChange={setTab}
          items={[
            { key: "build", label: "Build" },
            { key: "preview", label: "Preview" },
            { key: "assign", label: "Assign" },
            { key: "results", label: "Results" },
            { key: "teach", label: "Teach" },
          ]}
        />
      </div>
      <div id="hx-course-panel" role="tabpanel" className="flex min-h-0 flex-1 flex-col">
        {tab === "build" && (
          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            <nav aria-label="Course outline" className="thin-scroll shrink-0 border-b border-line p-3 md:w-[290px] md:overflow-y-auto md:border-b-0 md:border-r">
              <button type="button" onClick={() => setSel({ kind: "course" })} className={`w-full rounded-control px-2 py-1.5 text-left text-[13px] ${sel.kind === "course" ? "bg-white/[0.06] text-slate-50" : "text-slate-300 hover:bg-white/[0.03]"}`}>
                Course details
              </button>
              {course.modules.map((m, mi) => (
                <div key={m.id} className="mt-3">
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => setSel({ kind: "module", id: m.id })} className={`min-w-0 flex-1 truncate rounded-control px-2 py-1 text-left text-[11.5px] uppercase tracking-[0.12em] ${sel.kind === "module" && sel.id === m.id ? "bg-white/[0.06] text-slate-100" : "text-slate-500 hover:text-slate-300"}`}>
                      {m.title || `Module ${mi + 1}`}
                    </button>
                    <IconButton label="Move module up" icon={ArrowUp} disabled={mi === 0} onClick={() => setCourse({ ...course, modules: move(course.modules, mi, -1) })} />
                    <IconButton label="Move module down" icon={ArrowDown} disabled={mi === course.modules.length - 1} onClick={() => setCourse({ ...course, modules: move(course.modules, mi, 1) })} />
                  </div>
                  <ol className="ml-2 border-l border-line pl-2">
                    {m.lessons.map((l, li) => (
                      <li key={l.id} className="flex items-center gap-1">
                        <button type="button" onClick={() => setSel({ kind: "lesson", id: l.id })} className={`min-w-0 flex-1 truncate rounded-control px-2 py-1 text-left text-[13px] ${sel.kind === "lesson" && sel.id === l.id ? "bg-white/[0.06] text-slate-50" : "text-slate-300 hover:bg-white/[0.03]"}`}>
                          {l.title || "Untitled lesson"} <span className="text-[11px] text-slate-500">{l.blocks.length}</span>
                        </button>
                        <IconButton label="Move lesson up" icon={ArrowUp} disabled={li === 0} onClick={() => setCourse({ ...course, modules: course.modules.map((x) => (x.id === m.id ? { ...x, lessons: move(x.lessons, li, -1) } : x)) })} />
                        <IconButton label="Move lesson down" icon={ArrowDown} disabled={li === m.lessons.length - 1} onClick={() => setCourse({ ...course, modules: course.modules.map((x) => (x.id === m.id ? { ...x, lessons: move(x.lessons, li, 1) } : x)) })} />
                      </li>
                    ))}
                  </ol>
                  {m.lessons.length < LIMITS.lessons && (
                    <button
                      type="button"
                      onClick={() => {
                        const l: Lesson = { id: newId(), title: "", summary: "", minutes: 15, objectives: [], prerequisites: [], completion: "visit", blocks: [] };
                        setCourse({ ...course, modules: course.modules.map((x) => (x.id === m.id ? { ...x, lessons: [...x.lessons, l] } : x)) });
                        setSel({ kind: "lesson", id: l.id });
                      }}
                      className="ml-4 mt-1 inline-flex items-center gap-1 text-[12px] text-cyan-200/80 hover:text-cyan-100"
                    >
                      <Plus size={12} /> Lesson
                    </button>
                  )}
                </div>
              ))}
              {course.modules.length < LIMITS.modules && (
                <Button
                  size="sm"
                  variant="ghost"
                  icon={Plus}
                  className="mt-4"
                  onClick={() => {
                    const m = { id: newId(), title: "", lessons: [] };
                    setCourse({ ...course, modules: [...course.modules, m] });
                    setSel({ kind: "module", id: m.id });
                  }}
                >
                  Module
                </Button>
              )}
              <p className="mt-6 text-[11.5px] leading-snug text-slate-500">Changes are saved to the draft. Students see only what you publish. Ctrl+S saves.</p>
              {problems.length > 0 && (
                <div className="mt-4">
                  <p className="text-[11.5px] uppercase tracking-[0.12em] text-slate-500">Before publishing</p>
                  <ul className="mt-1 list-disc pl-4 text-[12px] text-amber-100/80">
                    {problems.slice(0, 6).map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </div>
              )}
            </nav>
            <section className="thin-scroll min-w-0 flex-1 overflow-y-auto p-5 sm:p-8">
              {sel.kind === "course" && <CourseDetails course={course} set={setCourse} access={access} setAccess={setAccess} code={loaded.code} published={published} />}
              {mod && (
                <div className="flex max-w-[560px] flex-col gap-4">
                  <Field label="Module title">
                    <input value={mod.title} maxLength={100} onChange={(e) => setCourse({ ...course, modules: course.modules.map((x) => (x.id === mod.id ? { ...x, title: e.target.value } : x)) })} className={field} />
                  </Field>
                  <Button
                    size="sm"
                    variant="danger"
                    icon={Trash2}
                    className="self-start"
                    onClick={async () => {
                      if (!(await confirmAction({ title: "Remove this module?", body: `It and its ${mod.lessons.length} lesson${mod.lessons.length === 1 ? "" : "s"} are removed from the draft.`, confirm: "Remove" }))) return;
                      setCourse({ ...course, modules: course.modules.filter((x) => x.id !== mod.id) });
                      setSel({ kind: "course" });
                    }}
                  >
                    Remove module
                  </Button>
                </div>
              )}
              {lesson && (
                <>
                  <LessonEditor lesson={lesson} course={course} set={setLesson} />
                  <Button
                    size="sm"
                    variant="danger"
                    icon={Trash2}
                    className="mt-8"
                    onClick={async () => {
                      if (!(await confirmAction({ title: "Remove this lesson?", body: "It is removed from the draft, with its blocks.", confirm: "Remove" }))) return;
                      setCourse({ ...course, modules: course.modules.map((m) => ({ ...m, lessons: m.lessons.filter((x) => x.id !== lesson.id).map((x) => ({ ...x, prerequisites: x.prerequisites.filter((p) => p !== lesson.id) })) })) });
                      setSel({ kind: "course" });
                    }}
                  >
                    Remove lesson
                  </Button>
                </>
              )}
              {sel.kind !== "course" && !mod && !lesson && <p className="text-[13px] text-slate-500">Select something in the outline.</p>}
            </section>
          </div>
        )}
        {tab === "preview" && (
          <>
            <p className="flex items-center gap-2 border-b border-warning/30 bg-warning/[0.07] px-4 py-2 text-[12.5px] text-amber-100">
              <Eye size={13} /> Preview of the current draft{dirty && ", including unsaved changes"}. Nothing you do here is recorded, and it does not count as student progress.
            </p>
            <CoursePlayer course={course} mode="preview" rows={[]} record={async (_l, _b, question, given) => ({ ok: true, correct: question ? previewGrade(course, question, given) : null })} />
          </>
        )}
        {tab === "assign" && (
          <div className="thin-scroll flex-1 overflow-y-auto p-5 sm:p-8">
            <Assign id={id} course={loaded.course} published={published} />
          </div>
        )}
        {tab === "results" && (
          <div className="thin-scroll flex-1 overflow-y-auto p-5 sm:p-8">
            <Results id={id} />
          </div>
        )}
        {tab === "teach" && (
          <div className="thin-scroll flex-1 overflow-y-auto p-5 sm:p-8">
            <Teach id={id} course={loaded.course} published={published} />
          </div>
        )}
      </div>
      {!loaded.mine && <p className="border-t border-line px-4 py-1.5 text-[11.5px] text-slate-500">You are editing another faculty member&apos;s course as an institution administrator.</p>}
    </Shell>
  );
}

/** Preview grading mirrors the database: the given label must equal the stored key. */
function previewGrade(course: Course, question: string, given?: string) {
  for (const l of lessonsOf(course)) for (const b of l.blocks) if (b.type === "check") for (const q of b.questions) if (q.id === question) return q.answer === given;
  return false;
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen flex-col bg-ink-950">
      <TopNav />
      <main className="flex min-h-0 flex-1 flex-col">{children}</main>
    </div>
  );
}
