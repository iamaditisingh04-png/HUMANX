"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { MaskReveal } from "@/components/ui/motion/MaskReveal";
import { ease } from "@/lib/motion";
import Link from "next/link";
import { AlertTriangle, Columns2, GraduationCap, Info } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Expandable } from "@/components/ui/Expandable";
import { ErrorNotice, SkeletonHandoff } from "@/components/ui/feedback";
import { Pills } from "@/components/ui/Pills";
import { bookshelfUrl, PATHOLOGY } from "@/data/pathology";
import { useTutorStore } from "@/features/ai-tutor/tutorStore";
import { useLabStore } from "@/features/pathology-lab/labStore";
import { stageIndex } from "@/features/pathology-lab/ui/MechanismView";
import { inSentence, type DiseaseProfile } from "@/data/diseaseProfiles";
import { ORGANS } from "@/data/organs";
import { SYSTEM_BY_ID } from "@/data/systems";
import { useAnatomyStore } from "@/lib/store";
import { useMedicalData } from "@/lib/medical/useMedicalData";
import type { ConditionDetail, ResearchArticle } from "@/lib/medical/types";
import type { SectionKey, SummaryBlock } from "@/lib/medical/summarySections";
import { ExternalLink, ResearchLabLink, SourceBlock } from "@/features/organ-inspector/ExternalReferences";
import { topicForDisease } from "@/lib/research/anatomy";
import { DiseaseSchematic } from "./DiseaseSchematic";

export type DetailTab = "overview" | "compare" | "sources";

const SECTION_TITLE: Partial<Record<SectionKey, string>> = {
  overview: "Overview",
  causes: "Causes and risk factors",
  symptoms: "Symptoms",
  diagnosis: "Diagnosis",
  treatment: "Treatment",
  prevention: "Prevention",
};

export function Disclaimer({ compact }: { compact?: boolean }) {
  return (
    <p className={`flex items-start gap-2 rounded-control border border-amber-300/20 bg-warning-surface/80 px-3 py-2 leading-snug text-amber-100/80 ${compact ? "text-[10.5px]" : "text-[11.5px]"}`}>
      <AlertTriangle size={13} className="mt-px shrink-0" />
      <span>
        <b className="font-semibold">Educational only.</b> HUMANX is not a diagnostic tool and does not give medical advice. Talk to a qualified health professional
        about symptoms or treatment.
      </span>
    </p>
  );
}

function Blocks({ blocks }: { blocks: SummaryBlock[] }) {
  return (
    <div className="flex flex-col gap-2 text-[13.5px] leading-relaxed text-slate-300">
      {blocks.map((b, i) =>
        b.type === "p" ? (
          <p key={i}>{b.text}</p>
        ) : (
          <ul key={i} className="flex flex-col gap-1">
            {b.items.map((it, j) => (
              <li key={j} className="flex gap-2.5">
                <span className="mt-[9px] h-px w-2 shrink-0 bg-accent" />
                <span>
                  {it.text}
                  {it.sub.length > 0 && <span className="text-slate-400"> {it.text ? "— " : ""}{it.sub.join("; ")}</span>}
                </span>
              </li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}

function AffectedList({ profile }: { profile: DiseaseProfile }) {
  const loadedIds = useAnatomyStore((s) => s.loadedIds);
  const selectedId = useAnatomyStore((s) => s.selectedId);
  const { select, sendCamera } = useAnatomyStore.getState();
  return (
    <ul className="flex flex-col gap-2">
      {profile.affected.map((a) => {
        const organ = ORGANS[a.id];
        const available = loadedIds.includes(a.id);
        return (
          <li key={a.id}>
            <button
              type="button"
              disabled={!available}
              onClick={() => {
                select(a.id);
                sendCamera({ type: "focus", organId: a.id });
              }}
              title={available ? `Show ${organ?.name} in the viewer` : "Not in the current model"}
              className={`flex w-full items-start gap-2.5 rounded-control border px-2.5 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                selectedId === a.id ? "border-accent/50 bg-accent-soft" : "border-line hover:border-line-strong"
              }`}
            >
              <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${a.role === "primary" ? "bg-red-400/80" : "border border-red-300/70"}`} />
              <span className="min-w-0">
                <span className="flex items-center gap-2 text-[13.5px] text-slate-100">
                  {organ?.name ?? a.id}
                  <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">{a.role}</span>
                </span>
                <span className="mt-0.5 block text-[12.5px] leading-snug text-slate-300">{a.note}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function ModelNote({ profile }: { profile: DiseaseProfile }) {
  return (
    <p className="mt-2.5 flex items-start gap-2 text-[12px] leading-snug text-slate-500">
      <Info size={12} className="mt-px shrink-0" />
      <span>
        <b className="font-medium text-slate-400">3D model limits:</b> {profile.modelNote} No disease-specific 3D model is shown.
      </span>
    </p>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="flex list-disc flex-col gap-1.5 pl-4 text-[13.5px] leading-relaxed text-slate-300 marker:text-accent-strong">
      {items.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ul>
  );
}

/** The mechanism in words. With a simulation, each stage opens the drawing at that point. */
function Stages({ profile }: { profile: DiseaseProfile }) {
  const { stages, simulation } = PATHOLOGY[profile.id];
  const shown = useLabStore((s) => (s.view === "mechanism" && s.mode !== "healthy" ? stageIndex(stages, s.stage) : -1));
  return (
    <ol className="flex flex-col gap-1.5">
      {stages.map((s, i) => {
        const body = (
          <>
            <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11.5px] tabular-nums ${i === shown ? "bg-accent-strong text-[#06141a]" : "bg-white/[0.07] text-slate-300"}`}>{i + 1}</span>
            <span>
              <span className="block text-[13.5px] font-medium text-slate-100">{s.title}</span>
              <span className="mt-0.5 block text-[13px] leading-relaxed text-slate-300">{s.text}</span>
            </span>
          </>
        );
        return (
          <li key={s.title}>
            {simulation ? (
              <button
                type="button"
                aria-pressed={i === shown}
                onClick={() => {
                  const lab = useLabStore.getState();
                  if (lab.view !== "mechanism") lab.setView("mechanism");
                  lab.setPlaying(false);
                  lab.setMode(lab.mode === "compare" ? "compare" : "affected");
                  lab.setStage(s.at);
                }}
                className={`-mx-2 flex w-[calc(100%+1rem)] gap-3 rounded-control px-2 py-2 text-left transition-colors ${i === shown ? "bg-accent-soft" : "hover:bg-white/[0.04]"}`}
              >
                {body}
              </button>
            ) : (
              <div className="flex gap-3 py-2">{body}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** The unchanged MedlinePlus text, fetched live. Kept apart from HUMANX's own summaries. */
function LiveMedlinePlus({ profile }: { profile: DiseaseProfile }) {
  const { state, retry } = useMedicalData<ConditionDetail>(`/api/medical/condition?disease=${profile.id}`, 0);
  const details = state.status === "ready" ? state.data.items : [];
  return (
    <SkeletonHandoff loading={state.status === "loading" || state.status === "idle"} rows={4}>
      {state.status === "error" && (
        <ErrorNotice what={`MedlinePlus could not be loaded. ${state.error}`} fix="Check your connection and try again. The summaries above do not need it." onRetry={retry}>
          <ExternalLink href={profile.medlinePlus.url}>Read it on MedlinePlus</ExternalLink>
        </ErrorNotice>
      )}
      {state.status === "ready" && !details.length && (
        <p className="text-[13px] leading-relaxed text-slate-400">
          MedlinePlus did not return this page just now. <ExternalLink href={profile.medlinePlus.url}>Read it on MedlinePlus</ExternalLink>
        </p>
      )}
      {details.map((detail) => (
        <article key={detail.url} className="mb-5">
          <h4 className="mb-1 text-[14px] font-medium text-slate-50">{detail.title}</h4>
          {detail.sections.map((s, i) => (
            <Expandable key={`${s.key}-${i}`} title={s.heading ?? SECTION_TITLE[s.key] ?? "More"} defaultOpen={i === 0} hint={s.sorted ? "auto-grouped" : undefined}>
              <Blocks blocks={s.blocks} />
            </Expandable>
          ))}
          <p className="border-t border-line pt-2 text-[11.5px] leading-relaxed text-slate-500">
            Text from <ExternalLink href={detail.url}>MedlinePlus: {detail.title}</ExternalLink>
            {detail.credit && <> ({detail.credit})</>}, {state.status === "ready" && state.data.source.attribution}.{" "}
            {!detail.structured && "This page has no headings, so its sentences were grouped automatically; the wording is unchanged. "}
            Retrieved {state.status === "ready" ? new Date(state.data.fetchedAt).toLocaleDateString() : ""}.
          </p>
        </article>
      ))}
    </SkeletonHandoff>
  );
}

function OverviewTab({ profile }: { profile: DiseaseProfile }) {
  const p = PATHOLOGY[profile.id];
  const [live, setLive] = useState(false);
  const organ = profile.affected.find((a) => a.role === "primary")?.id;
  return (
    <>
      <p className="measure pb-4 pt-4 text-[14px] leading-relaxed text-slate-200">{p.overview}</p>
      <Expandable title="How it develops" hint={p.simulation ? "select a stage to see it" : undefined}>
        <Stages profile={profile} />
      </Expandable>
      <Expandable title="Affected structures">
        <AffectedList profile={profile} />
        <ModelNote profile={profile} />
      </Expandable>
      <Expandable title="Causes and risk factors" defaultOpen={false}>
        <Bullets items={p.causes} />
      </Expandable>
      <Expandable title="Symptoms" defaultOpen={false}>
        <Bullets items={p.symptoms} />
      </Expandable>
      <Expandable title="How it is diagnosed" defaultOpen={false}>
        <p className="text-[13.5px] leading-relaxed text-slate-300">{p.diagnosis}</p>
      </Expandable>
      <Expandable title="Treatment overview" defaultOpen={false}>
        <p className="text-[13.5px] leading-relaxed text-slate-300">{p.treatment}</p>
        <p className="mt-2 text-[12.5px] leading-relaxed text-slate-400">General information only. Treatment for a person is decided with a health professional.</p>
      </Expandable>
      <Expandable title="Link to other systems" defaultOpen={false}>
        <p className="text-[13.5px] leading-relaxed text-slate-300">{p.connection}</p>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-[13px]">
          {organ && ORGANS[organ] && (
            <Link href={`/explorer?focus=${organ}`} className="text-accent hover:underline">
              Open the {ORGANS[organ].name.replace(/^(Left|Right) | \((Left|Right)\)/, "").toLowerCase()} in Body Explorer
            </Link>
          )}
          <Link href="/living" className="text-accent hover:underline">
            See normal function in Living Human
          </Link>
          <Link href="/dissection" className="text-accent hover:underline">
            Find it in the Dissection Lab
          </Link>
        </div>
      </Expandable>

      <div className="border-t border-line py-4">
        <p className="text-[12px] leading-relaxed text-slate-500">
          These are short HUMANX summaries for learning, written from the pages under Sources. They are not clinical guidance.
        </p>
        <div className="mt-3">
          {live ? (
            <LiveMedlinePlus profile={profile} />
          ) : (
            <Button size="sm" onClick={() => setLive(true)}>
              Read the full MedlinePlus text here
            </Button>
          )}
        </div>
      </div>
    </>
  );
}

function CompareColumn({ profile, affected }: { profile: DiseaseProfile; affected: boolean }) {
  const primary = profile.affected.filter((a) => a.role === "primary").map((a) => ORGANS[a.id]).filter(Boolean);
  const unique = primary.filter((o, i) => primary.findIndex((p) => p.functions.join() === o.functions.join()) === i);
  return (
    <div className={`flex min-w-0 flex-col gap-3 rounded-control border p-3 ${affected ? "border-red-400/25 bg-red-500/[0.03]" : "border-emerald-400/20 bg-emerald-400/[0.02]"}`}>
      <p className={`font-mono text-[10.5px] uppercase tracking-[0.14em] ${affected ? "text-red-200/80" : "text-emerald-200/80"}`}>
        {affected ? `With ${inSentence(profile.name)}` : "Healthy anatomy"}
      </p>
      {profile.schematic ? (
        <DiseaseSchematic kind={profile.schematic} affected={affected} diseaseName={inSentence(profile.name)} />
      ) : (
        <p className="rounded-control border border-dashed border-line px-2.5 py-3 text-[11px] leading-snug text-slate-500">
          There is no drawing for this condition yet. The body view {affected ? "highlights the affected structures" : "shows normal anatomy"}.
        </p>
      )}
      {affected ? (
        <ul className="flex flex-col gap-1.5">
          {profile.changes.map((c) => (
            <li key={c} className="flex gap-2.5 text-[12px] leading-snug text-slate-300">
              <span className="mt-[7px] h-px w-2 shrink-0 bg-red-300/70" />
              {c}
            </li>
          ))}
        </ul>
      ) : (
        <>
          <p className="text-[12px] leading-relaxed text-slate-300">{profile.healthy}</p>
          {unique.map((o) => (
            <div key={o.id}>
              <p className="text-[11px] font-medium text-slate-400">Normal {o.name.replace(/^(Left|Right) | \((Left|Right)\)/, "").toLowerCase()} function</p>
              <ul className="mt-1 flex flex-col gap-1">
                {o.functions.map((f) => (
                  <li key={f} className="flex gap-2.5 text-[11.5px] leading-snug text-slate-400">
                    <span className="mt-[7px] h-px w-2 shrink-0 bg-emerald-300/60" />
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

function CompareTab({ profile }: { profile: DiseaseProfile }) {
  const stacked = useLabStore((x) => x.view === "mechanism");
  return (
    <div className="py-4">
      {PATHOLOGY[profile.id].simulation && (
        <div className="mb-4">
          <Button
            variant="primary"
            icon={Columns2}
            onClick={() => {
              const lab = useLabStore.getState();
              lab.setView("mechanism");
              lab.setMode("compare");
            }}
          >
            Compare side by side in 3D
          </Button>
        </div>
      )}
      <div className={`grid gap-3 ${stacked ? "" : "sm:grid-cols-2"}`}>
        <CompareColumn profile={profile} affected={false} />
        <CompareColumn profile={profile} affected />
      </div>
      <ModelNote profile={profile} />
      <p className="mt-2 text-[10.5px] leading-relaxed text-slate-500">
        Healthy/affected summaries are HUMANX educational text describing well-established anatomy and pathology. For full detail see{" "}
        <ExternalLink href={profile.nih.url}>{profile.nih.label}</ExternalLink> and <ExternalLink href={profile.medlinePlus.url}>MedlinePlus</ExternalLink>.
      </p>
    </div>
  );
}

function SourcesTab({ profile }: { profile: DiseaseProfile }) {
  const research = useMedicalData<ResearchArticle>(`/api/medical/research?disease=${profile.id}`, 0);
  return (
    <div className="py-4">
      <h3 className="mb-2 text-[13.5px] font-medium text-slate-100">Reference pages</h3>
      <ul className="mb-5 flex flex-col gap-3">
        {references(profile).map((r) => (
          <li key={r.url}>
            <ExternalLink href={r.url}>{r.label}</ExternalLink>
            <p className="text-[12px] leading-snug text-slate-400">{r.about}</p>
          </li>
        ))}
      </ul>
      <ResearchLabLink href={topicForDisease(profile.id) ? `/research?topic=${topicForDisease(profile.id)!.id}` : null} />
      <SourceBlock title="Recent PubMed reviews" state={research.state} retry={research.retry} empty="No PubMed reviews matched.">
        {(items) => (
          <ul className="flex flex-col gap-2.5">
            {items.map((a) => (
              <li key={a.pmid}>
                <Link href={`/research/paper/pmid-${a.pmid}`} className="text-[12.5px] leading-snug text-slate-200 hover:text-accent">
                  {a.title}
                </Link>
                <p className="mt-0.5 font-mono text-[10.5px] tracking-wide text-slate-600">
                  {[a.authors, a.journal, a.year].filter(Boolean).join(" · ")} · PMID {a.pmid}
                </p>
              </li>
            ))}
          </ul>
        )}
      </SourceBlock>
      <h4 className="section-label mb-1.5 mt-4">How HUMANX uses these sources</h4>
      <ul className="flex flex-col gap-1 text-[12px] leading-relaxed text-slate-400">
        <li>• The full MedlinePlus text is fetched live and shown unchanged, with attribution. Responses are cached for up to a day.</li>
        <li>• Summaries, mechanism stages and the organ mapping are written by HUMANX from these pages. For NCBI Bookshelf, the chapter abstract was used.</li>
        <li>• Simulations are HUMANX drawings with idealised values. They are not taken from these sources and show no patient data.</li>
        <li>• Research reviews are listed for further reading and open in the Research Lab, where the record is shown as the source gives it.</li>
      </ul>
    </div>
  );
}

function references(profile: DiseaseProfile) {
  const book = PATHOLOGY[profile.id].bookshelf;
  return [
    { short: "M+", label: `MedlinePlus: ${profile.name}`, url: profile.medlinePlus.url, about: "U.S. National Library of Medicine. Plain-language health information." },
    ...(profile.alsoMedlinePlus ?? []).map((m) => ({ short: "M+", label: `MedlinePlus: ${m.term}`, url: m.url, about: "U.S. National Library of Medicine. Related page." })),
    { short: "NIH", label: profile.nih.label, url: profile.nih.url, about: "National Institutes of Health. In-depth reference." },
    { short: "NCBI", label: `StatPearls: ${book.title}`, url: bookshelfUrl(book.id), about: "Textbook chapter for health professionals, on NCBI Bookshelf." },
  ];
}

/** The condition's sources as a small stack that fans out on hover or keyboard focus. */
function SourceFan({ profile }: { profile: DiseaseProfile }) {
  return (
    <div className="group flex items-center gap-3">
      <ul className="flex" aria-label="Sources">
        {references(profile).map((r, i) => (
          <li key={r.url} className={`transition-[margin] duration-300 ease-[var(--ease-out-soft)] ${i ? "-ml-2 group-focus-within:ml-1 group-hover:ml-1" : ""}`}>
            <a
              href={r.url}
              target="_blank"
              rel="noreferrer"
              title={r.label}
              aria-label={`${r.label} (opens in a new tab)`}
              className="grid h-8 w-8 place-items-center rounded-full border border-ink-900 bg-ink-800 text-[9.5px] font-semibold text-slate-200 transition-colors hover:bg-accent hover:text-[#06141a]"
            >
              {r.short}
            </a>
          </li>
        ))}
      </ul>
      <span className="text-[12px] text-slate-500">Sources</span>
    </div>
  );
}

export function DiseaseDetails({ profile, tab, onTab }: { profile: DiseaseProfile; tab: DetailTab; onTab: (t: DetailTab) => void }) {
  const system = SYSTEM_BY_ID[profile.system];
  return (
    <div className="px-4 pb-6">
      <p className="mb-1.5 flex items-center gap-2 pt-4 text-[12.5px] text-slate-400">
        <span className="h-[7px] w-[7px] rounded-[2px]" style={{ background: system.color }} />
        {system.name} system
      </p>
      <MaskReveal as="h2" text={profile.name} step={0.06} className="block font-display text-[30px] font-normal leading-[1.08] tracking-[-0.02em] text-medical" />
      {profile.aliases.length > 0 && <p className="mt-1 text-[12.5px] text-slate-400">Also called {profile.aliases.join(", ")}</p>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <SourceFan profile={profile} />
        <Button size="sm" variant="ai" icon={GraduationCap} onClick={() => useTutorStore.getState().setOpen(true)}>
          Ask about this
        </Button>
      </div>
      <div className="mt-3">
        <Disclaimer compact />
      </div>
      <div className="mt-4">
        <Pills
          kind="tabs"
          label="Condition information"
          panelId="hx-condition-panel"
          value={tab}
          onChange={onTab}
          items={[
            { key: "overview", label: "Overview" },
            { key: "compare", label: "Healthy or changed" },
            { key: "sources", label: "Sources" },
          ]}
        />
      </div>
      <motion.div id="hx-condition-panel" role="tabpanel" key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: ease.out }}>
        {tab === "overview" && <OverviewTab profile={profile} />}
        {tab === "compare" && <CompareTab profile={profile} />}
        {tab === "sources" && <SourcesTab profile={profile} />}
      </motion.div>
    </div>
  );
}
