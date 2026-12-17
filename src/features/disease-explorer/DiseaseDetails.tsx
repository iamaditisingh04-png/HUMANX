"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { MaskReveal } from "@/components/ui/motion/MaskReveal";
import { ease, spring } from "@/lib/motion";
import { AlertTriangle, ArrowUpRight, ChevronDown, Info, RotateCw } from "lucide-react";
import type { DiseaseProfile } from "@/data/diseaseProfiles";
import { ORGANS } from "@/data/organs";
import { SYSTEM_BY_ID } from "@/data/systems";
import { useAnatomyStore } from "@/lib/store";
import { useMedicalData } from "@/lib/medical/useMedicalData";
import type { ConditionDetail, ResearchArticle } from "@/lib/medical/types";
import type { SectionKey, SummaryBlock } from "@/lib/medical/summarySections";
import { ExternalLink, SourceBlock } from "@/features/organ-inspector/ExternalReferences";
import { DiseaseSchematic } from "./DiseaseSchematic";

export type DetailTab = "overview" | "compare" | "sources";

const SECTION_ORDER: { key: SectionKey; title: string }[] = [
  { key: "overview", title: "Overview" },
  { key: "causes", title: "Causes & risk factors" },
  { key: "symptoms", title: "Symptoms" },
  { key: "diagnosis", title: "Diagnosis" },
  { key: "treatment", title: "Treatment overview" },
];

export function Disclaimer({ compact }: { compact?: boolean }) {
  return (
    <p className={`flex items-start gap-2 rounded-[4px] border border-amber-300/20 bg-[#17130c]/80 px-3 py-2 leading-snug text-amber-100/80 ${compact ? "text-[10.5px]" : "text-[11.5px]"}`}>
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
    <div className="flex flex-col gap-2 text-[12.5px] leading-relaxed text-slate-300">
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

function Collapsible({ title, children, defaultOpen = true, hint }: { title: string; children: React.ReactNode; defaultOpen?: boolean; hint?: string }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-t border-line py-3">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between text-left">
        <h4 className="section-label">{title}</h4>
        <span className="flex items-center gap-2">
          {hint && <span className="font-mono text-[9px] uppercase tracking-wider text-slate-600">{hint}</span>}
          <ChevronDown size={12} className={`text-slate-600 transition-transform ${open ? "rotate-180" : ""}`} />
        </span>
      </button>
      {open && <div className="mt-2.5">{children}</div>}
    </section>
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
              className={`flex w-full items-start gap-2.5 rounded-[4px] border px-2.5 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                selectedId === a.id ? "border-accent/50 bg-accent-soft" : "border-line hover:border-line-strong"
              }`}
            >
              <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${a.role === "primary" ? "bg-red-400/80" : "border border-red-300/70"}`} />
              <span className="min-w-0">
                <span className="flex items-center gap-2 text-[12.5px] text-slate-100">
                  {organ?.name ?? a.id}
                  <span className="font-mono text-[9px] uppercase tracking-wider text-slate-500">{a.role}</span>
                </span>
                <span className="mt-0.5 block text-[11.5px] leading-snug text-slate-400">{a.note}</span>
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
    <p className="mt-2.5 flex items-start gap-2 text-[11px] leading-snug text-slate-500">
      <Info size={12} className="mt-px shrink-0" />
      <span>
        <b className="font-medium text-slate-400">3D model limits:</b> {profile.modelNote} No disease-specific 3D model is shown.
      </span>
    </p>
  );
}

function OverviewTab({ profile }: { profile: DiseaseProfile }) {
  const { state, retry } = useMedicalData<ConditionDetail>(`/api/medical/condition?disease=${profile.id}`, 0);
  const detail = state.status === "ready" ? state.data.items[0] : undefined;

  return (
    <>
      <Collapsible title="Affected structures" hint="HUMANX mapping">
        <AffectedList profile={profile} />
        <ModelNote profile={profile} />
      </Collapsible>

      {(state.status === "loading" || state.status === "idle") && (
        <div className="flex flex-col gap-3 border-t border-line py-4" aria-busy aria-label="Loading MedlinePlus information">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex flex-col gap-1.5">
              <div className="hx-skeleton h-2.5 w-1/3 rounded-[2px]" />
              <div className="hx-skeleton h-2 w-full rounded-[2px]" />
              <div className="hx-skeleton h-2 w-5/6 rounded-[2px]" />
            </div>
          ))}
        </div>
      )}

      {state.status === "error" && (
        <div className="border-t border-line py-4">
          <div className="flex items-center justify-between gap-2 rounded-[4px] border border-line px-3 py-2.5 text-[12px] text-slate-400">
            <span>Couldn&apos;t load MedlinePlus: {state.error}</span>
            <button type="button" onClick={retry} className="flex shrink-0 items-center gap-1 text-slate-300 hover:text-white">
              <RotateCw size={12} /> Retry
            </button>
          </div>
          <p className="mt-2 text-[11.5px] text-slate-500">
            You can still read the source directly: <ExternalLink href={profile.medlinePlus.url}>MedlinePlus</ExternalLink> ·{" "}
            <ExternalLink href={profile.nih.url}>{profile.nih.label}</ExternalLink>
          </p>
        </div>
      )}

      {state.status === "ready" && !detail && (
        <p className="border-t border-line py-4 text-[12px] text-slate-500">
          MedlinePlus did not return its page for this condition right now. Read it directly: <ExternalLink href={profile.medlinePlus.url}>MedlinePlus</ExternalLink>
        </p>
      )}

      {detail && (
        <>
          {SECTION_ORDER.map(({ key, title }) => {
            const section = detail.sections.find((s) => s.key === key);
            return (
              <Collapsible key={key} title={title} defaultOpen={key === "overview" || key === "symptoms"} hint={section?.sorted ? "auto-grouped" : undefined}>
                {section ? (
                  <Blocks blocks={section.blocks} />
                ) : (
                  <p className="text-[12px] text-slate-500">
                    Not covered in the MedlinePlus summary. See <ExternalLink href={profile.nih.url}>{profile.nih.label}</ExternalLink>.
                  </p>
                )}
              </Collapsible>
            );
          })}
          {detail.sections
            .filter((s) => !SECTION_ORDER.some((o) => o.key === s.key))
            .map((s) => (
              <Collapsible key={`${s.key}-${s.heading}`} title={s.key === "prevention" ? "Prevention" : (s.heading ?? "More")} defaultOpen={false}>
                <Blocks blocks={s.blocks} />
              </Collapsible>
            ))}
          <div className="border-t border-line py-3 text-[10.5px] leading-relaxed text-slate-500">
            Text from <ExternalLink href={detail.url}>MedlinePlus: {detail.title}</ExternalLink>
            {detail.credit && <> ({detail.credit})</>}, {state.status === "ready" && state.data.source.attribution}.{" "}
            {!detail.structured && "This summary has no headings, so its sentences were grouped into sections automatically; the wording is unchanged. "}
            Retrieved {new Date(state.status === "ready" ? state.data.fetchedAt : "").toLocaleDateString()}.
          </div>
        </>
      )}
    </>
  );
}

function CompareColumn({ profile, affected }: { profile: DiseaseProfile; affected: boolean }) {
  const primary = profile.affected.filter((a) => a.role === "primary").map((a) => ORGANS[a.id]).filter(Boolean);
  const unique = primary.filter((o, i) => primary.findIndex((p) => p.functions.join() === o.functions.join()) === i);
  return (
    <div className={`flex min-w-0 flex-col gap-3 rounded-[6px] border p-3 ${affected ? "border-red-400/25 bg-red-500/[0.03]" : "border-emerald-400/20 bg-emerald-400/[0.02]"}`}>
      <p className={`font-mono text-[10px] uppercase tracking-[0.14em] ${affected ? "text-red-200/80" : "text-emerald-200/80"}`}>
        {affected ? `With ${profile.name.toLowerCase()}` : "Healthy anatomy"}
      </p>
      {profile.schematic ? (
        <DiseaseSchematic kind={profile.schematic} affected={affected} diseaseName={profile.name.toLowerCase()} />
      ) : (
        <p className="rounded-[4px] border border-dashed border-line px-2.5 py-3 text-[11px] leading-snug text-slate-500">
          No verified illustration available for this condition. The 3D viewer {affected ? "highlights the affected structures" : "shows the normal model"}.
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
              <p className="text-[11px] font-medium text-slate-400">Normal {o.name.replace(/ \((Left|Right)\)/, "").toLowerCase()} function</p>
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
  return (
    <div className="border-t border-line py-3">
      <div className="grid gap-3 sm:grid-cols-2">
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
    <div className="border-t border-line py-3">
      <h4 className="section-label mb-2">Reference pages</h4>
      <ul className="mb-4 flex flex-col gap-2">
        <li>
          <ExternalLink href={profile.medlinePlus.url}>MedlinePlus — {profile.name}</ExternalLink>
          <p className="text-[11px] text-slate-500">U.S. National Library of Medicine. Source of the overview, causes, symptoms, diagnosis and treatment text.</p>
        </li>
        <li>
          <ExternalLink href={profile.nih.url}>{profile.nih.label}</ExternalLink>
          <p className="text-[11px] text-slate-500">National Institutes of Health. In-depth reference for the anatomy changes.</p>
        </li>
      </ul>
      <SourceBlock title="Recent PubMed reviews" state={research.state} retry={research.retry} empty="No PubMed reviews matched.">
        {(items) => (
          <ul className="flex flex-col gap-2.5">
            {items.map((a) => (
              <li key={a.pmid}>
                <ExternalLink href={a.url}>{a.title}</ExternalLink>
                <p className="mt-0.5 font-mono text-[9.5px] tracking-wide text-slate-600">
                  {[a.authors, a.journal, a.year].filter(Boolean).join(" · ")} · PMID {a.pmid}
                </p>
              </li>
            ))}
          </ul>
        )}
      </SourceBlock>
      <h4 className="section-label mb-1.5 mt-4">How HUMANX uses these sources</h4>
      <ul className="flex flex-col gap-1 text-[11px] leading-snug text-slate-500">
        <li>• Medical text is fetched live from MedlinePlus and shown unchanged, with attribution. Responses are cached for up to a day.</li>
        <li>• The affected-structure mapping and the healthy/affected summaries are written by HUMANX for teaching and link to these sources.</li>
        <li>• Research reviews are listed for further reading; HUMANX does not summarise them.</li>
      </ul>
    </div>
  );
}

export function DiseaseDetails({ profile, tab, onTab }: { profile: DiseaseProfile; tab: DetailTab; onTab: (t: DetailTab) => void }) {
  const system = SYSTEM_BY_ID[profile.system];
  return (
    <div className="px-4 pb-6">
      <p className="mb-1.5 flex items-center gap-1.5 pt-4 font-mono text-[9.5px] uppercase tracking-[0.14em] text-slate-500">
        <span className="h-[6px] w-[6px] rounded-[1px]" style={{ background: system.color }} />
        {system.name} system
      </p>
      <MaskReveal as="h2" text={profile.name} step={0.06} className="block font-display text-[30px] font-normal leading-[1.05] tracking-[-0.02em] text-medical" />
      {profile.aliases.length > 0 && <p className="mt-1 text-[11.5px] text-slate-500">Also: {profile.aliases.join(", ")}</p>}
      <div className="mt-3">
        <Disclaimer compact />
      </div>

      <div role="tablist" aria-label="Disease information" className="mt-4 flex gap-1 border-b border-line">
        {(
          [
            ["overview", "Overview"],
            ["compare", "Healthy vs affected"],
            ["sources", "Sources"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            role="tab"
            type="button"
            aria-selected={tab === key}
            onClick={() => onTab(key)}
            className={`relative px-2.5 pb-2.5 pt-1 text-[12px] transition-colors ${tab === key ? "text-slate-100" : "text-slate-500 hover:text-slate-200"}`}
          >
            {label}
            {tab === key && (
              <motion.span
                layoutId="hx-disease-tab"
                transition={spring.soft}
                className="absolute inset-x-2 -bottom-px h-px bg-accent shadow-[0_0_8px_rgba(111,166,200,0.9)]"
              />
            )}
          </button>
        ))}
      </div>

      <motion.div
        role="tabpanel"
        key={tab}
        initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        transition={{ duration: 0.35, ease: ease.out }}
      >
        {tab === "overview" && <OverviewTab profile={profile} />}
        {tab === "compare" && <CompareTab profile={profile} />}
        {tab === "sources" && <SourcesTab profile={profile} />}
      </motion.div>

      <a href={profile.medlinePlus.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-200">
        Open the MedlinePlus page <ArrowUpRight size={11} />
      </a>
    </div>
  );
}
