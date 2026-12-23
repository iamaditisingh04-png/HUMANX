"use client";

import { useMemo, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { DISEASE_PROFILES } from "@/data/diseaseProfiles";
import { ORGANS } from "@/data/organs";
import { getTopic } from "@/data/topics";
import { BANK } from "@/features/challenge-arena/bank/all";
import { BODY_NAME } from "@/components/anatomy/BodySwitch";
import { variantsWith } from "@/lib/modelConfig";
import { checkQuestion, LAYERS } from "@/features/classroom/model";
import { SEQUENCES } from "@/features/dissection/content/sequences";
import { LAYERS as DISSECTION_LAYERS } from "@/features/dissection/layers";
import { TopicPicker } from "@/features/learning/ui/TopicPicker";
import { SIMS } from "@/features/living-human/content";
import type { SystemId } from "@/types/anatomy";
import { canCompare, LIMITS, newId, questionText, type Block, type BlockType, type Question } from "../model";
import { ResearchEditor } from "./ResearchEditor";
import { field } from "./Studio";

const area = "w-full rounded-control border border-line-strong bg-ink-950 px-3 py-2 text-[13.5px] leading-relaxed text-slate-100 placeholder:text-slate-600 focus:border-accent/60 focus:outline-none";
const ORGAN_OPTIONS = Object.values(ORGANS).sort((a, b) => a.name.localeCompare(b.name));
const LAYER_NAME: Record<string, string> = { skin: "Skin", translucent: "Translucent", dissected: "Dissected", skeletal: "Skeletal" };

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-[12.5px] text-slate-300">
      {label}
      {children}
      {hint && <span className="text-[11.5px] text-slate-500">{hint}</span>}
    </label>
  );
}

/** A short list of single-line entries (objectives, prompts). */
export function ListField({ label, values, max, maxLength, placeholder, onChange }: { label: string; values: string[]; max: number; maxLength: number; placeholder: string; onChange: (v: string[]) => void }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-[12.5px] text-slate-300">
        {label} <span className="text-slate-500">(up to {max})</span>
      </legend>
      {values.map((v, i) => (
        <div key={i} className="flex gap-1.5">
          <input value={v} maxLength={maxLength} aria-label={`${label} ${i + 1}`} onChange={(e) => onChange(values.map((x, j) => (j === i ? e.target.value : x)))} className={field} />
          <button type="button" aria-label={`Remove ${label.toLowerCase()} ${i + 1}`} onClick={() => onChange(values.filter((_, j) => j !== i))} className="grid w-8 shrink-0 place-items-center text-slate-500 hover:text-red-200">
            <X size={14} />
          </button>
        </div>
      ))}
      {values.length < max && (
        <Button size="sm" variant="ghost" icon={Plus} className="self-start" onClick={() => onChange([...values, ""])}>
          {values.length ? "Add another" : placeholder}
        </Button>
      )}
    </fieldset>
  );
}

function OrganSelect({ value, onChange, label }: { value: string; onChange: (id: string) => void; label: string }) {
  return (
    <Field label={label}>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={field}>
        {ORGAN_OPTIONS.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function newBlock(type: BlockType): Block {
  const id = newId();
  switch (type) {
    case "explorer":
      return { id, type, structure: "heart", highlight: [], layer: "translucent", text: "", refs: [] };
    case "living":
      return { id, type, sim: "heartbeat", level: "beginner", objective: "", interaction: "" };
    case "dissection":
      return { id, type, guide: SEQUENCES[0].id, layer: null, text: "" };
    case "pathology":
      return { id, type, disease: DISEASE_PROFILES[0].id, objective: "", compare: false, text: "" };
    case "check":
      return { id, type, title: "", questions: [], passPct: 70, attempts: 0, objective: null };
    case "tutor":
      return { id, type, instructions: "", prompts: [], topic: null };
    case "research":
      return { id, type, title: "", task: "", papers: [] };
  }
}

export function BlockEditor({ block: b, onChange, objectives, systems }: { block: Block; onChange: (b: Block) => void; objectives: string[]; systems: SystemId[] }) {
  const set = (patch: Partial<Block>) => onChange({ ...b, ...patch } as Block);
  switch (b.type) {
    case "explorer":
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <OrganSelect label="Structure to focus on" value={b.structure} onChange={(structure) => set({ structure, variant: undefined })} />
          <Field label="Body">
            <select value={b.variant ?? ""} onChange={(e) => set({ variant: (e.target.value || undefined) as typeof b.variant })} className={field}>
              <option value="">Any body that has it</option>
              {variantsWith([b.structure]).map((v) => (
                <option key={v} value={v}>
                  {BODY_NAME[v]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Layer">
            <select value={b.layer} onChange={(e) => set({ layer: e.target.value as typeof b.layer })} className={field}>
              {LAYERS.map((l) => (
                <option key={l} value={l}>
                  {LAYER_NAME[l]}
                </option>
              ))}
            </select>
          </Field>
          <div className="sm:col-span-2">
            <p className="mb-1.5 text-[12.5px] text-slate-300">Also highlight</p>
            <div className="flex flex-wrap items-center gap-1.5">
              {b.highlight.map((h) => (
                <span key={h} className="inline-flex items-center gap-1 rounded-control border border-accent/30 px-2 py-0.5 text-[12px] text-cyan-50">
                  {ORGANS[h]?.name}
                  <button type="button" aria-label={`Stop highlighting ${ORGANS[h]?.name}`} onClick={() => set({ highlight: b.highlight.filter((x) => x !== h) })}>
                    <X size={11} />
                  </button>
                </span>
              ))}
              {b.highlight.length < 12 && (
                <select value="" aria-label="Add a structure to highlight" onChange={(e) => e.target.value && set({ highlight: [...b.highlight, e.target.value] })} className={`${field} h-7 w-auto text-[12.5px]`}>
                  <option value="">Add…</option>
                  {ORGAN_OPTIONS.filter((o) => !b.highlight.includes(o.id)).map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
          <div className="sm:col-span-2">
            <Field label="Explanation" hint="Leave empty to show HUMANX's own description of the structure.">
              <textarea value={b.text} maxLength={1200} rows={4} onChange={(e) => set({ text: e.target.value })} className={area} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <p className="mb-1.5 text-[12.5px] text-slate-300">References (https links, up to {LIMITS.refs})</p>
            {b.refs.map((r, i) => (
              <div key={i} className="mb-1.5 flex gap-1.5">
                <input value={r.label} maxLength={80} placeholder="Label" aria-label={`Reference ${i + 1} label`} onChange={(e) => set({ refs: b.refs.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} className={`${field} w-1/3`} />
                <input value={r.url} maxLength={300} placeholder="https://" aria-label={`Reference ${i + 1} link`} onChange={(e) => set({ refs: b.refs.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })} className={field} />
                <button type="button" aria-label="Remove reference" onClick={() => set({ refs: b.refs.filter((_, j) => j !== i) })} className="grid w-8 shrink-0 place-items-center text-slate-500 hover:text-red-200">
                  <X size={14} />
                </button>
              </div>
            ))}
            {b.refs.length < LIMITS.refs && (
              <Button size="sm" variant="ghost" icon={Plus} onClick={() => set({ refs: [...b.refs, { label: "", url: "" }] })}>
                Add reference
              </Button>
            )}
          </div>
        </div>
      );
    case "living":
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Simulation">
            <select value={b.sim} onChange={(e) => set({ sim: e.target.value as typeof b.sim })} className={field}>
              {SIMS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Level">
            <select value={b.level} onChange={(e) => set({ level: e.target.value as typeof b.level })} className={field}>
              <option value="beginner">Beginner</option>
              <option value="advanced">Advanced</option>
            </select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Learning objective">
              <input value={b.objective} maxLength={300} onChange={(e) => set({ objective: e.target.value })} className={field} placeholder="e.g. Describe the order of the cardiac cycle" />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="What students should do" hint="Students open the simulation in a new tab and mark it done themselves.">
              <textarea value={b.interaction} maxLength={600} rows={3} onChange={(e) => set({ interaction: e.target.value })} className={area} placeholder="e.g. Slow the heart rate and watch when the valves close." />
            </Field>
          </div>
        </div>
      );
    case "dissection":
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Start with">
            <select
              value={b.guide ? `guide:${b.guide}` : `layer:${b.layer}`}
              onChange={(e) => {
                const [kind, v] = e.target.value.split(":");
                set(kind === "guide" ? { guide: v, layer: null } : { guide: null, layer: v as typeof b.layer });
              }}
              className={field}
            >
              <optgroup label="Guided dissection">
                {SEQUENCES.map((s) => (
                  <option key={s.id} value={`guide:${s.id}`}>
                    {s.title}
                  </option>
                ))}
              </optgroup>
              <optgroup label="One layer on its own">
                {DISSECTION_LAYERS.filter((l) => l.id !== "fascia").map((l) => (
                  <option key={l.id} value={`layer:${l.id}`}>
                    {l.name}
                  </option>
                ))}
              </optgroup>
            </select>
          </Field>
          <p className="self-end text-[11.5px] leading-snug text-slate-500">{b.layer ? DISSECTION_LAYERS.find((l) => l.id === b.layer)?.coverage : SEQUENCES.find((s) => s.id === b.guide)?.gaps}</p>
          <div className="sm:col-span-2">
            <Field label="Explanation" hint="Leave empty to show the guide's own objective.">
              <textarea value={b.text} maxLength={1200} rows={3} onChange={(e) => set({ text: e.target.value })} className={area} />
            </Field>
          </div>
        </div>
      );
    case "pathology":
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Condition">
            <select value={b.disease} onChange={(e) => set({ disease: e.target.value, compare: b.compare && canCompare(e.target.value) })} className={field}>
              {DISEASE_PROFILES.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </Field>
          <label className={`flex items-center gap-2 self-end pb-2 text-[12.5px] ${canCompare(b.disease) ? "text-slate-300" : "text-slate-600"}`}>
            <input type="checkbox" checked={b.compare} disabled={!canCompare(b.disease)} onChange={(e) => set({ compare: e.target.checked })} className="accent-cyan-400" />
            Open with healthy and affected side by side{!canCompare(b.disease) && " (not available for this condition)"}
          </label>
          <div className="sm:col-span-2">
            <Field label="Learning objective">
              <input value={b.objective} maxLength={300} onChange={(e) => set({ objective: e.target.value })} className={field} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Explanation" hint="Leave empty to show the lab's description of the healthy structure.">
              <textarea value={b.text} maxLength={1200} rows={3} onChange={(e) => set({ text: e.target.value })} className={area} />
            </Field>
          </div>
        </div>
      );
    case "check":
      return <CheckEditor block={b} onChange={onChange} objectives={objectives} systems={systems} />;
    case "research":
      return <ResearchEditor block={b} onChange={onChange} />;
    case "tutor":
      return (
        <div className="flex flex-col gap-3">
          <Field label="Instructions for students" hint="Shown above the questions. The tutor's own rules on accuracy and sources always apply.">
            <textarea value={b.instructions} maxLength={800} rows={3} onChange={(e) => set({ instructions: e.target.value })} className={area} placeholder="e.g. Ask the tutor how the valves prevent backflow, then check its sources." />
          </Field>
          <ListField label="Starter questions" values={b.prompts} max={LIMITS.prompts} maxLength={200} placeholder="Add a starter question" onChange={(prompts) => set({ prompts })} />
          <TutorTopic value={b.topic} onChange={(topic) => set({ topic })} />
        </div>
      );
  }
}

function TutorTopic({ value, onChange }: { value: Extract<Block, { type: "tutor" }>["topic"]; onChange: (t: Extract<Block, { type: "tutor" }>["topic"]) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <p className="mb-1.5 text-[12.5px] text-slate-300">Subject the tutor should assume (optional)</p>
      <div className="flex flex-wrap items-center gap-2">
        {value && <span className="rounded-control border border-accent/30 px-2 py-0.5 text-[12.5px] text-cyan-50">{getTopic(value)?.title}</span>}
        <Button size="sm" onClick={() => setOpen(!open)}>
          {open ? "Done" : value ? "Change" : "Choose"}
        </Button>
        {value && (
          <Button size="sm" variant="ghost" onClick={() => onChange(null)}>
            Clear
          </Button>
        )}
      </div>
      {open && (
        <div className="mt-2 border-y border-line py-3">
          <TopicPicker
            label="Find a subject"
            chosen={(k) => k === value}
            onPick={(k) => {
              onChange(k);
              setOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
}

function CheckEditor({ block: b, onChange, objectives, systems }: { block: Extract<Block, { type: "check" }>; onChange: (b: Block) => void; objectives: string[]; systems: SystemId[] }) {
  const set = (patch: Partial<typeof b>) => onChange({ ...b, ...patch });
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState<"none" | "arena" | "custom">("none");
  const candidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    const used = new Set(b.questions.flatMap((x) => (x.source === "arena" ? [x.arena] : [])));
    return BANK.filter((x) => checkQuestion(x.id) && !used.has(x.id) && (!systems.length || systems.includes(x.system)) && (!q || x.q.toLowerCase().includes(q))).slice(0, 30);
  }, [search, systems, b.questions]);
  const full = b.questions.length >= LIMITS.questions;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <Field label="Title (optional)">
            <input value={b.title} maxLength={100} onChange={(e) => set({ title: e.target.value })} className={field} />
          </Field>
        </div>
        <Field label="Pass mark (%)">
          <input type="number" min={0} max={100} value={b.passPct} onChange={(e) => set({ passPct: Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0))) })} className={field} />
        </Field>
        <Field label="Attempts per question">
          <select value={b.attempts} onChange={(e) => set({ attempts: Number(e.target.value) })} className={field}>
            <option value={0}>Unlimited</option>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </Field>
        <div className="sm:col-span-4">
          <Field label="Course objective this check measures" hint="Used to show which objectives students find hardest.">
            <select value={b.objective ?? ""} onChange={(e) => set({ objective: e.target.value === "" ? null : Number(e.target.value) })} className={field}>
              <option value="">None</option>
              {objectives.map((o, i) =>
                o.trim() ? (
                  <option key={i} value={i}>
                    {o}
                  </option>
                ) : null,
              )}
            </select>
          </Field>
        </div>
      </div>

      <ol className="flex flex-col gap-2">
        {b.questions.map((q, i) => (
          <li key={q.id} className="rounded-control border border-line p-3">
            <div className="flex items-start justify-between gap-3">
              <p className="text-[13px] text-slate-100">
                {i + 1}. {questionText(q)}
                <span className="ml-2 text-[11px] text-slate-500">{q.source === "arena" ? "Challenge Arena" : "Your question"}</span>
              </p>
              <button type="button" aria-label="Remove question" onClick={() => set({ questions: b.questions.filter((x) => x.id !== q.id) })} className="text-slate-500 hover:text-red-200">
                <Trash2 size={13} />
              </button>
            </div>
            <p className="mt-1 text-[12px] text-emerald-200/80">Answer: {q.answer || "—"}</p>
            {q.source === "custom" && <CustomQuestionEditor q={q} onChange={(nq) => set({ questions: b.questions.map((x) => (x.id === q.id ? nq : x)) })} />}
          </li>
        ))}
      </ol>

      {!full && (
        <div className="flex gap-2">
          <Button size="sm" icon={Plus} variant={adding === "arena" ? "primary" : "secondary"} onClick={() => setAdding(adding === "arena" ? "none" : "arena")}>
            From the Challenge Arena
          </Button>
          <Button
            size="sm"
            icon={Plus}
            onClick={() => {
              set({ questions: [...b.questions, { id: newId(), source: "custom", q: "", options: ["", ""], answer: "", explain: "" }] });
              setAdding("none");
            }}
          >
            Write a question
          </Button>
        </div>
      )}
      {adding === "arena" && !full && (
        <div className="rounded-control border border-line p-3">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={systems.length ? "Search questions in this course's systems" : "Search the question bank"} aria-label="Search questions" className={field} />
          <ul className="thin-scroll mt-2 max-h-64 overflow-y-auto">
            {candidates.length === 0 && <li className="py-2 text-[12.5px] text-slate-500">No multiple-choice or true/false questions match.</li>}
            {candidates.map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  onClick={() => set({ questions: [...b.questions, { id: newId(), source: "arena", arena: x.id, answer: x.type === "choice" ? x.options[0] : x.type === "truefalse" ? (x.answer ? "True" : "False") : "" } as Question] })}
                  className="w-full border-b border-line py-2 text-left text-[12.5px] text-slate-200 last:border-b-0 hover:text-cyan-100"
                >
                  {x.q}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function CustomQuestionEditor({ q, onChange }: { q: Extract<Question, { source: "custom" }>; onChange: (q: Question) => void }) {
  const set = (patch: Partial<typeof q>) => onChange({ ...q, ...patch });
  return (
    <div className="mt-3 flex flex-col gap-2">
      <input value={q.q} maxLength={300} placeholder="Question" aria-label="Question" onChange={(e) => set({ q: e.target.value })} className={field} />
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1 text-[12px] text-slate-400">Options: select the right one</legend>
        {q.options.map((o, i) => (
          <div key={i} className="flex items-center gap-2">
            <input type="radio" name={`ans-${q.id}`} checked={!!o && q.answer === o} disabled={!o} onChange={() => set({ answer: o })} aria-label={`Option ${i + 1} is right`} className="accent-emerald-400" />
            <input
              value={o}
              maxLength={140}
              placeholder={`Option ${i + 1}`}
              aria-label={`Option ${i + 1}`}
              onChange={(e) => {
                const options = q.options.map((x, j) => (j === i ? e.target.value : x));
                set({ options, answer: q.answer === o ? e.target.value : q.answer });
              }}
              className={field}
            />
            {q.options.length > 2 && (
              <button type="button" aria-label={`Remove option ${i + 1}`} onClick={() => set({ options: q.options.filter((_, j) => j !== i), answer: q.answer === o ? "" : q.answer })} className="text-slate-500 hover:text-red-200">
                <X size={13} />
              </button>
            )}
          </div>
        ))}
        {q.options.length < 6 && (
          <Button size="sm" variant="ghost" icon={Plus} className="self-start" onClick={() => set({ options: [...q.options, ""] })}>
            Add option
          </Button>
        )}
      </fieldset>
      <textarea value={q.explain} maxLength={600} rows={2} placeholder="Explanation shown after answering" aria-label="Explanation" onChange={(e) => set({ explain: e.target.value })} className={area} />
      {(!q.q || q.options.filter(Boolean).length < 2 || !q.answer) && <p className="text-[11.5px] text-amber-200">Incomplete questions are left out when the course is saved: it needs the question, two options and the right answer.</p>}
    </div>
  );
}
