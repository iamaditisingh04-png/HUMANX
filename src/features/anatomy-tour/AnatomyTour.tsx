"use client";

import { useCallback, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, Crosshair } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { ModelStatusOverlay } from "@/features/body-explorer/ModelStatusOverlay";
import { getOrgan } from "@/data/organs";
import { useAnatomyStore } from "@/lib/store";
import { TOUR_CHAPTERS } from "./chapters";
import { tourScroll, useTourStore } from "./tourState";
import { ScrollCameraRig } from "./ScrollCameraRig";

const AnatomyCanvas = dynamic(() => import("@/components/anatomy/AnatomyCanvas"), { ssr: false });

/** Continuous chapter index from the scroll position: section centres map to whole numbers. */
function progressFrom(scroller: HTMLElement, sections: HTMLElement[]) {
  const anchor = scroller.scrollTop + scroller.clientHeight / 2;
  const centres = sections.map((s) => s.offsetTop + s.offsetHeight / 2);
  if (anchor <= centres[0]) return 0;
  for (let i = 0; i < centres.length - 1; i++) {
    if (anchor < centres[i + 1]) return i + (anchor - centres[i]) / (centres[i + 1] - centres[i]);
  }
  return centres.length - 1;
}

export function AnatomyTour() {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<HTMLElement[]>([]);
  const chapter = useTourStore((s) => s.chapter);
  const manual = useTourStore((s) => s.manual);
  const loadedIds = useAnatomyStore((s) => s.loadedIds);

  // Reduced-motion preference (live).
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => useTourStore.getState().setReducedMotion(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  // Enter the tour in a clean state; restore explorer defaults on leave.
  useEffect(() => {
    const s = useAnatomyStore.getState();
    s.select(null);
    s.isolate(null);
    s.resetVisibility();
    if (s.autoRotate) s.toggleAutoRotate();
    tourScroll.progress = 0;
    useTourStore.setState({ chapter: 0, manual: false });
    return () => {
      const s = useAnatomyStore.getState();
      s.setHighlight([]);
      s.setLayerMode("translucent");
    };
  }, []);

  const onScroll = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const p = progressFrom(el, sectionRefs.current);
    tourScroll.progress = p;
    const t = useTourStore.getState();
    t.setManual(false); // scrolling hands the camera back to the story
    t.setChapter(Math.round(p));
  }, []);

  // Each chapter sets its layer and highlighted structures.
  useEffect(() => {
    const ch = TOUR_CHAPTERS[chapter];
    const s = useAnatomyStore.getState();
    s.setLayerMode(ch.layer);
    s.setHighlight(ch.focus.filter((id) => loadedIds.includes(id)));
  }, [chapter, loadedIds]);

  const goTo = (i: number) => {
    const reduce = useTourStore.getState().reducedMotion;
    sectionRefs.current[i]?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
  };

  return (
    <div className="flex h-screen flex-col bg-ink-950">
      <TopNav />
      <div className="relative flex min-h-0 flex-1 flex-col md:flex-row">
        <main className="relative h-[45vh] min-w-0 shrink-0 md:h-auto md:flex-1" aria-label="3D anatomy viewport">
          <AnatomyCanvas>
            <ScrollCameraRig />
          </AnatomyCanvas>
          <ModelStatusOverlay />

          {/* Chapter rail */}
          <nav aria-label="Tour chapters" className="absolute left-4 top-1/2 hidden -translate-y-1/2 flex-col gap-2.5 md:flex">
            {TOUR_CHAPTERS.map((ch, i) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => goTo(i)}
                aria-current={i === chapter ? "step" : undefined}
                className="group flex items-center gap-2.5"
              >
                <span className={`h-px transition-all duration-300 ${i === chapter ? "w-6 bg-accent-strong" : "w-3 bg-slate-600 group-hover:w-5 group-hover:bg-slate-400"}`} />
                <span className={`font-mono text-[10.5px] uppercase tracking-[0.16em] transition-opacity ${i === chapter ? "text-slate-300 opacity-100" : "text-slate-500 opacity-0 group-hover:opacity-100"}`}>
                  {ch.eyebrow}
                </span>
              </button>
            ))}
          </nav>

          {manual && (
            <button
              type="button"
              onClick={() => useTourStore.getState().setManual(false)}
              className="glass absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-control px-3 py-1.5 text-[11.5px] text-slate-300 hover:text-slate-50"
            >
              <Crosshair size={13} /> Free camera — scroll or click to resume the tour
            </button>
          )}
        </main>

        <div
          ref={scrollerRef}
          onScroll={onScroll}
          className="panel thin-scroll relative min-h-0 flex-1 overflow-y-auto border-line md:w-[420px] md:flex-none md:border-l"
          aria-label="Tour narrative"
        >
          <div className="h-[6vh] md:h-[30vh]" aria-hidden />
          {TOUR_CHAPTERS.map((ch, i) => {
            const structures = ch.focus.filter((id) => loadedIds.includes(id));
            const active = i === chapter;
            return (
              <section
                key={ch.id}
                ref={(el) => {
                  if (el) sectionRefs.current[i] = el;
                }}
                aria-labelledby={`tour-${ch.id}`}
                className={`flex min-h-[48vh] flex-col justify-center px-5 py-6 transition-opacity md:min-h-[70vh] md:px-8 md:py-0 duration-500 ${active ? "opacity-100" : "opacity-35"}`}
              >
                <p className="section-label mb-3 flex items-center gap-2">
                  <span className="tabular-nums text-slate-600">{String(i + 1).padStart(2, "0")}</span>
                  {ch.eyebrow}
                </p>
                <h2 id={`tour-${ch.id}`} className="font-display text-[28px] font-medium leading-tight tracking-tight text-slate-50">
                  {ch.title}
                </h2>
                <p className="mt-4 text-[14px] leading-relaxed text-slate-400">{ch.body}</p>

                {ch.facts.length > 0 && (
                  <ul className="mt-6 flex flex-col border-t border-line">
                    {ch.facts.map((f) => (
                      <li key={f} className="flex gap-3 border-b border-line py-2.5 text-[12.5px] text-slate-300">
                        <span className="mt-[8px] h-px w-2.5 shrink-0 bg-accent" />
                        {f}
                      </li>
                    ))}
                  </ul>
                )}

                {structures.length > 0 && (
                  <div className="mt-5 flex flex-wrap gap-1.5">
                    {[...new Set(structures.map((id) => getOrgan(id)?.name.replace(/ \((Left|Right)\)$/, "") ?? id))].map((name) => (
                      <span key={name} className="rounded-xs border border-line px-2 py-1 text-[11px] text-slate-400">
                        {name}
                      </span>
                    ))}
                  </div>
                )}

                {i === TOUR_CHAPTERS.length - 1 && (
                  <Link
                    href="/explorer"
                    className="mt-6 inline-flex w-fit items-center gap-2 rounded-control border border-accent/40 bg-accent-soft px-3.5 py-2 text-[12.5px] text-slate-100 hover:border-accent"
                  >
                    Open the explorer <ArrowRight size={14} />
                  </Link>
                )}
              </section>
            );
          })}
          <div className="h-[20vh] md:h-[30vh]" aria-hidden />
        </div>
      </div>
    </div>
  );
}
