"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, BookMarked, BookOpen, Check, Columns3, ExternalLink, LockOpen } from "lucide-react";
import { designsOf, DESIGN, noticeSummary } from "@/lib/research/evidence";
import { doiUrl } from "@/lib/research/ids";
import type { AbstractPart, Paper } from "@/lib/research/types";
import { useResearch } from "../store";

const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The date at the precision the source gave: "2024", "Mar 2024" or "12 Mar 2024". */
export function formatDate(d: string | null): string | null {
  if (!d) return null;
  const [y, m, day] = d.split("-");
  if (!m) return y;
  const mon = MONTH[Number(m) - 1];
  if (!mon) return y;
  return day ? `${Number(day)} ${mon} ${y}` : `${mon} ${y}`;
}

/** Up to three names, then how many more the source lists. */
export function formatAuthors(authors: string[], total = authors.length): string | null {
  if (!authors.length) return null;
  const shown = authors.slice(0, 3).join(", ");
  const more = Math.max(total, authors.length) - 3;
  return more > 0 ? `${shown} and ${more} more` : shown;
}

export function abstractText(parts: AbstractPart[] | null): string {
  return (parts ?? []).map((p) => (p.label ? `${p.label}: ${p.text}` : p.text)).join(" ");
}

export function Badge({ children, tone = "plain", title }: { children: React.ReactNode; tone?: "plain" | "accent" | "warn" | "error" | "ok"; title?: string }) {
  const tones = {
    plain: "border-line text-slate-300",
    accent: "border-accent/35 text-cyan-100",
    warn: "border-warning/40 bg-warning/[0.07] text-amber-100",
    error: "border-error/50 bg-error/10 text-red-100",
    ok: "border-success/35 text-emerald-100",
  };
  return (
    <span title={title} className={`inline-flex items-center gap-1 rounded-xs border px-1.5 py-[1px] text-[11px] leading-[18px] ${tones[tone]}`}>
      {children}
    </span>
  );
}

/** Identifiers with links to where they resolve. */
export function Identifiers({ paper }: { paper: Paper }) {
  const items: { label: string; href: string }[] = [];
  if (paper.pmid) items.push({ label: `PMID ${paper.pmid}`, href: `https://pubmed.ncbi.nlm.nih.gov/${paper.pmid}/` });
  if (paper.pmcid) items.push({ label: paper.pmcid, href: `https://europepmc.org/article/PMC/${paper.pmcid}` });
  if (paper.doi) items.push({ label: `DOI ${paper.doi}`, href: doiUrl(paper.doi) });
  if (paper.kind === "book") items.push({ label: paper.id.slice(4), href: paper.sourceUrl });
  if (!items.length) return null;
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] text-slate-500">
      {items.map((i) => (
        <a key={i.label} href={i.href} target="_blank" rel="noopener noreferrer" className="hover:text-cyan-200">
          {i.label}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      ))}
    </span>
  );
}

export function PaperBadges({ paper }: { paper: Paper }) {
  const notice = noticeSummary(paper);
  return (
    <span className="flex flex-wrap gap-1.5">
      {notice.level === "retracted" && (
        <Badge tone="error">
          <AlertTriangle size={11} aria-hidden /> Retracted
        </Badge>
      )}
      {notice.level === "concern" && <Badge tone="warn">Expression of concern</Badge>}
      {notice.level === "corrected" && <Badge tone="plain">Correction published</Badge>}
      {designsOf(paper).map((d) => (
        <Badge key={d} tone={d === "preprint" ? "warn" : "accent"} title={DESIGN[d].about}>
          {DESIGN[d].label}
        </Badge>
      ))}
      {paper.openAccess && (
        <Badge tone="ok">
          <LockOpen size={11} aria-hidden /> Open access
        </Badge>
      )}
    </span>
  );
}

/** One search result: everything shown comes from the source record. */
export function PaperCard({ paper, topic }: { paper: Paper; topic?: string | null }) {
  const saved = useResearch((s) => !!s.papers[paper.id]);
  const comparing = useResearch((s) => s.compare.includes(paper.id));
  const save = useResearch((s) => s.save);
  const unsave = useResearch((s) => s.unsave);
  const toggleCompare = useResearch((s) => s.toggleCompare);
  const [open, setOpen] = useState(false);
  const abs = abstractText(paper.abstract);
  const meta = [paper.journal ?? paper.book, formatDate(paper.date)].filter(Boolean).join(" · ");
  const authors = formatAuthors(paper.authors, paper.authorsTotal);

  return (
    <article className="group rounded-card border border-line bg-ink-900/60 p-4 transition-colors hover:border-line-strong">
      <PaperBadges paper={paper} />
      <h3 className="mt-2 text-[15px] font-medium leading-snug text-slate-50">
        <Link href={`/research/paper/${paper.id}`} className="hover:text-cyan-100">
          {paper.title}
        </Link>
      </h3>
      {authors && <p className="mt-1 text-[12.5px] text-slate-400">{authors}</p>}
      {meta && <p className="mt-0.5 text-[12.5px] italic text-slate-400">{meta}</p>}
      {abs ? (
        <div className="mt-2.5">
          <p className={`measure text-[13px] leading-relaxed text-slate-300 ${open ? "" : "line-clamp-3"}`}>{abs}</p>
          {abs.length > 280 && (
            <button type="button" onClick={() => setOpen(!open)} className="mt-1 text-[12px] text-cyan-200/80 hover:text-cyan-100" aria-expanded={open}>
              {open ? "Show less" : "Show the whole abstract"}
            </button>
          )}
        </div>
      ) : (
        <p className="mt-2.5 text-[12.5px] text-slate-500">{paper.kind === "book" ? "Bookshelf gives no summary here; read the chapter on NCBI Bookshelf." : "No abstract in the index for this record."}</p>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <Identifiers paper={paper} />
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => (saved ? unsave(paper.id) : save(paper, topic ?? null))}
            aria-pressed={saved}
            className={`inline-flex h-8 items-center gap-1.5 rounded-control border px-2.5 text-[12px] ${saved ? "border-accent/50 bg-accent-soft text-cyan-50" : "border-line text-slate-300 hover:border-accent/40"}`}
          >
            {saved ? <Check size={13} aria-hidden /> : <BookMarked size={13} aria-hidden />} {saved ? "Saved" : "Save"}
          </button>
          {paper.kind !== "book" && (
            <button
              type="button"
              onClick={() => toggleCompare(paper.id)}
              aria-pressed={comparing}
              className={`inline-flex h-8 items-center gap-1.5 rounded-control border px-2.5 text-[12px] ${comparing ? "border-accent/50 bg-accent-soft text-cyan-50" : "border-line text-slate-300 hover:border-accent/40"}`}
            >
              <Columns3 size={13} aria-hidden /> {comparing ? "In comparison" : "Compare"}
            </button>
          )}
          {paper.kind === "book" ? (
            <a href={paper.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-control border border-line px-2.5 text-[12px] text-slate-200 hover:border-accent/40">
              <ExternalLink size={13} aria-hidden /> Read on Bookshelf<span className="sr-only"> (opens in a new tab)</span>
            </a>
          ) : (
            <Link href={`/research/paper/${paper.id}`} className="inline-flex h-8 items-center gap-1.5 rounded-control bg-accent px-2.5 text-[12px] font-medium text-[#06141a] hover:brightness-110">
              <BookOpen size={13} aria-hidden /> Read
            </Link>
          )}
        </div>
      </div>
      <p className="mt-2 text-[10.5px] uppercase tracking-[0.14em] text-slate-600">From {paper.providers.join(" and ")}</p>
    </article>
  );
}
