"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, Plus, UserMinus } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { Button } from "@/components/ui/Button";
import { confirmAction } from "@/components/ui/confirm";
import { EmptyState, ErrorNotice, SkeletonText } from "@/components/ui/feedback";
import { toast } from "@/components/ui/toast";
import { useAccount } from "@/features/progress/account";
import { AvatarMark } from "@/features/progress/ui/AccountPanel";
import { call, useJson, type StaffRole } from "../client";

interface Row {
  id: string;
  institution_id: string;
  mine: boolean;
  status: "draft" | "published";
  title: string;
  lessons: number;
  updated_at: string;
  published_at: string | null;
  enrolled: number;
  active_7d: number;
}

export const field = "h-9 w-full rounded-control border border-line-strong bg-ink-950 px-3 text-[13.5px] text-slate-100 placeholder:text-slate-600 focus:border-accent/60 focus:outline-none";
const when = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

function NewCourse({ roles }: { roles: StaffRole[] }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [institution, setInstitution] = useState(roles[0].institution);
  const [busy, setBusy] = useState(false);
  const create = async () => {
    setBusy(true);
    const r = await call<{ id: string }>("/api/studio/courses", { method: "POST", body: { title, institution } });
    setBusy(false);
    if (r.ok) router.push(`/studio/courses/${r.data.id}`);
    else toast(r.error, { tone: "error" });
  };
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void create();
      }}
    >
      <label className="flex min-w-[240px] flex-1 flex-col gap-1.5 text-[12.5px] text-slate-300">
        New course title
        <input value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} className={field} placeholder="e.g. The thoracic organs" />
      </label>
      {roles.length > 1 && (
        <label className="flex flex-col gap-1.5 text-[12.5px] text-slate-300">
          Institution
          <select value={institution} onChange={(e) => setInstitution(e.target.value)} className={field}>
            {roles.map((r) => (
              <option key={r.institution} value={r.institution}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <Button type="submit" variant="primary" icon={Plus} busy={busy} disabledReason={title.trim().length >= 3 ? undefined : "Give the course a title"}>
        Create course
      </Button>
    </form>
  );
}

function CourseRow({ c }: { c: Row }) {
  return (
    <li className="border-b border-line last:border-b-0">
      <Link href={`/studio/courses/${c.id}`} className="group flex flex-wrap items-center justify-between gap-3 py-3">
        <div className="min-w-0">
          <p className="truncate text-[14.5px] text-slate-100 group-hover:text-cyan-100">{c.title || "Untitled course"}</p>
          <p className="text-[12px] text-slate-500">
            {c.lessons} lesson{c.lessons === 1 ? "" : "s"} · edited {when(c.updated_at)}
            {c.status === "published" && ` · ${c.enrolled} enrolled`}
            {!c.mine && " · another faculty member's course"}
          </p>
        </div>
        <span className="inline-flex items-center gap-2 text-[12px]">
          <span className={`rounded-full border px-2 py-0.5 ${c.status === "published" ? "border-emerald-400/30 text-emerald-200" : "border-line-strong text-slate-400"}`}>{c.status === "published" ? "Published" : "Draft"}</span>
          <ArrowRight size={13} className="text-slate-500 group-hover:text-cyan-200" aria-hidden />
        </span>
      </Link>
    </li>
  );
}

function Staff({ role }: { role: StaffRole }) {
  const list = useJson<{ staff: { user_id: string; display_name: string; role: string; created_at: string }[] }>(`/api/studio/staff?institution=${role.institution}`);
  const [email, setEmail] = useState("");
  const [as, setAs] = useState<"faculty" | "admin">("faculty");
  const [busy, setBusy] = useState(false);
  const add = async () => {
    setBusy(true);
    const r = await call("/api/studio/staff", { method: "POST", body: { institution: role.institution, email, role: as } });
    setBusy(false);
    if (!r.ok) return toast(r.error, { tone: "error" });
    setEmail("");
    toast("Added");
    void list.reload();
  };
  return (
    <section aria-labelledby={`staff-${role.institution}`} className="border-t border-line pt-6">
      <h2 id={`staff-${role.institution}`} className="font-display text-[20px] text-medical">
        Faculty at {role.name}
      </h2>
      <p className="mb-4 mt-1 text-[12.5px] text-slate-500">You are an administrator. People must have signed in to HUMANX once before they can be added. Only display names are shown here.</p>
      <form
        className="mb-4 flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
      >
        <label className="flex min-w-[220px] flex-1 flex-col gap-1.5 text-[12.5px] text-slate-300">
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} autoComplete="off" />
        </label>
        <select value={as} onChange={(e) => setAs(e.target.value as "faculty" | "admin")} aria-label="Role" className={`${field} w-auto`}>
          <option value="faculty">Faculty</option>
          <option value="admin">Administrator</option>
        </select>
        <Button type="submit" busy={busy} disabledReason={email.includes("@") ? undefined : "Enter an email"}>
          Add
        </Button>
      </form>
      {list.error ? (
        <ErrorNotice what={list.error} fix="Try again." onRetry={() => void list.reload()} />
      ) : !list.data ? (
        <SkeletonText rows={2} />
      ) : (
        <ul>
          {list.data.staff.map((p) => (
            <li key={p.user_id} className="flex items-center justify-between gap-3 border-b border-line py-2 text-[13px] last:border-b-0">
              <span className="text-slate-200">
                {p.display_name} <span className="text-slate-500">· {p.role === "admin" ? "Administrator" : "Faculty"}</span>
              </span>
              <button
                type="button"
                aria-label={`Remove ${p.display_name}`}
                className="text-slate-500 hover:text-red-200"
                onClick={async () => {
                  if (!(await confirmAction({ title: `Remove ${p.display_name}?`, body: "They lose access to the studio. Their courses stay with the institution and administrators can still edit them.", confirm: "Remove" }))) return;
                  const r = await call(`/api/studio/staff?institution=${role.institution}&user=${p.user_id}`, { method: "DELETE" });
                  if (r.ok) void list.reload();
                  else toast(r.error, { tone: "error" });
                }}
              >
                <UserMinus size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function Studio({ roles }: { roles: StaffRole[] }) {
  const profile = useAccount((s) => s.profile)!;
  const courses = useJson<{ courses: Row[] }>("/api/studio/courses");
  const list = courses.data?.courses ?? [];
  const drafts = list.filter((c) => c.status === "draft");
  const published = list.filter((c) => c.status === "published");
  const recent = [...list].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 3);
  const enrolled = published.reduce((n, c) => n + c.enrolled, 0);
  const active = published.reduce((n, c) => n + c.active_7d, 0);

  return (
    <div className="flex h-screen flex-col bg-ink-950">
      <TopNav />
      <main className="thin-scroll flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-[1080px] flex-col gap-10 px-4 py-10 sm:px-6">
          <header className="flex flex-wrap items-end justify-between gap-6">
            <div className="flex items-center gap-4">
              <AvatarMark avatar={profile.avatar} size={52} />
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-cyan-200/60">Faculty Studio</p>
                <h1 className="font-display text-[30px] leading-tight text-medical">{profile.display_name}</h1>
                <p className="text-[12.5px] text-slate-400">{roles.map((r) => `${r.role === "admin" ? "Administrator" : "Faculty"} · ${r.name}`).join("  /  ")}</p>
              </div>
            </div>
            <dl className="flex gap-8 text-right">
              {[
                ["Courses", list.length],
                ["Published", published.length],
                ["Enrolled", enrolled],
                ["Active this week", active],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[11px] uppercase tracking-[0.12em] text-slate-500">{k}</dt>
                  <dd className="font-display text-[24px] tabular-nums text-slate-100">{courses.data ? v : "–"}</dd>
                </div>
              ))}
            </dl>
          </header>

          <section className="border-t border-line pt-6">
            <NewCourse roles={roles} />
          </section>

          {courses.error ? (
            <ErrorNotice what={courses.error} fix="Check your connection and try again." onRetry={() => void courses.reload()} />
          ) : !courses.data ? (
            <SkeletonText rows={4} />
          ) : list.length === 0 ? (
            <EmptyState icon={BookOpen} title="No courses yet">
              Start with a title above. A course is made of modules and lessons; each lesson is a sequence of blocks that open real HUMANX content: a structure in 3D, a Living Human simulation, a guided dissection, a condition in the Pathology Lab, a knowledge check or the AI tutor.
            </EmptyState>
          ) : (
            <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
              <div className="flex flex-col gap-8">
                <section aria-labelledby="hx-drafts">
                  <h2 id="hx-drafts" className="mb-2 font-display text-[20px] text-medical">
                    Drafts <span className="text-[14px] text-slate-500">{drafts.length}</span>
                  </h2>
                  {drafts.length ? <ul>{drafts.map((c) => <CourseRow key={c.id} c={c} />)}</ul> : <p className="text-[13px] text-slate-500">No drafts.</p>}
                </section>
                <section aria-labelledby="hx-published">
                  <h2 id="hx-published" className="mb-2 font-display text-[20px] text-medical">
                    Published <span className="text-[14px] text-slate-500">{published.length}</span>
                  </h2>
                  {published.length ? <ul>{published.map((c) => <CourseRow key={c.id} c={c} />)}</ul> : <p className="text-[13px] text-slate-500">Nothing published yet. Students only see a course once it is published.</p>}
                </section>
              </div>
              <aside className="flex flex-col gap-8">
                <section aria-labelledby="hx-recent">
                  <h2 id="hx-recent" className="mb-2 font-display text-[18px] text-medical">
                    Recently edited
                  </h2>
                  <ul>{recent.map((c) => <CourseRow key={c.id} c={c} />)}</ul>
                </section>
                <section aria-labelledby="hx-activity">
                  <h2 id="hx-activity" className="mb-2 font-display text-[18px] text-medical">
                    Course activity
                  </h2>
                  {published.length === 0 ? (
                    <p className="text-[13px] text-slate-500">Activity appears once a course is published and students enrol.</p>
                  ) : (
                    <ul className="text-[13px]">
                      {published.map((c) => (
                        <li key={c.id} className="flex justify-between gap-3 border-b border-line py-2 last:border-b-0">
                          <span className="truncate text-slate-300">{c.title}</span>
                          <span className="shrink-0 tabular-nums text-slate-400">{c.enrolled === 0 ? "No students yet" : `${c.active_7d} of ${c.enrolled} active this week`}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </aside>
            </div>
          )}

          {roles.filter((r) => r.role === "admin").map((r) => (
            <Staff key={r.institution} role={r} />
          ))}
        </div>
      </main>
    </div>
  );
}
