"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { BODY_NAME } from "@/components/anatomy/BodySwitch";
import { TopNav } from "@/components/layout/TopNav";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { Pills } from "@/components/ui/Pills";
import { ORGANS } from "@/data/organs";
import { inModel, modelOf } from "@/lib/modelConfig";
import { useAnatomyStore } from "@/lib/store";
import type { AnatomyVariant } from "@/types/anatomy";
import { useCompareStore } from "./compareStore";
import { COMPARISONS, sizeOf } from "./content";

const CompareScene = dynamic(() => import("./CompareScene"), { ssr: false });
const BODIES: AnatomyVariant[] = ["female", "male"];

/** Female and male bodies side by side, at the same scale and from the same angle. */
export function CompareBodies() {
  const [id, setId] = useState(COMPARISONS[0].id);
  const topic = COMPARISONS.find((c) => c.id === id)!;
  const ids = useCompareStore((s) => s.ids);
  const selected = useAnatomyStore((s) => s.selectedId);
  const ready = useMemo(() => ({ female: !!ids.female, male: !!ids.male }), [ids]);

  // The comparison borrows the shared view settings and puts them back when the student leaves.
  useEffect(() => {
    const { hiddenIds, hiddenSystems, isolatedId, layerMode, highlightIds, selectedId } = useAnatomyStore.getState();
    useAnatomyStore.setState({ hiddenSystems: new Set(), isolatedId: null, highlightIds: [], selectedId: null, loadedIds: [] });
    useCompareStore.setState({ ids: {} });
    return () => useAnatomyStore.setState({ hiddenIds, hiddenSystems, isolatedId, layerMode, highlightIds, selectedId });
  }, []);
  useEffect(() => {
    const show = new Set(BODIES.flatMap((v) => topic.show[v]));
    useAnatomyStore.setState({ layerMode: topic.layer, selectedId: null, hiddenIds: new Set(Object.keys(ORGANS).filter((o) => !show.has(o))) });
  }, [topic]);

  const sizes = topic.measure && BODIES.map((v) => sizeOf(v, topic.measure!.ids));
  return (
    <div className="flex min-h-dvh flex-col bg-ink-950 lg:h-dvh">
      <TopNav />
      <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="relative h-[52vh] min-h-[340px] shrink-0 border-b border-line lg:h-auto lg:min-w-0 lg:flex-1 lg:border-b-0">
          <ErrorBoundary fallback={() => <p role="alert" className="grid h-full place-items-center p-6 text-center text-[13px] text-slate-300">The comparison could not be shown. A model failed to load, or 3D graphics are not available in this browser.</p>}>
            <CompareScene topic={topic} ready={ready} />
          </ErrorBoundary>
          {BODIES.map((v, i) => (
            <p key={v} id={`hx-compare-${v}`} style={{ left: i ? "75%" : "25%" }} className={`pointer-events-none absolute top-3 -translate-x-1/2 text-center font-mono text-[11px] uppercase tracking-[0.16em] text-slate-200`}>
              {BODY_NAME[v]}
              {!ready[v] && <span className="block text-[10px] normal-case tracking-normal text-slate-500">Loading…</span>}
            </p>
          ))}
          <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-[11.5px] text-slate-400">
            {selected ? `${ORGANS[selected].name}: ${BODIES.every((v) => inModel(v, selected)) ? "in both bodies" : `only in the ${BODIES.find((v) => inModel(v, selected))} model`}` : "Same scale, same angle. Drag to turn both. Select a structure to name it."}
          </p>
        </div>
        <aside className="thin-scroll border-line p-5 lg:w-[400px] lg:overflow-y-auto lg:border-l">
          <h1 className="font-display text-[26px] font-light leading-tight text-medical">Compare bodies</h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-slate-400">Two individual bodies, not two standards. Most of human anatomy is shared, and what differs varies from person to person.</p>
          <Pills wrap className="mt-4" label="What to compare" value={id} onChange={setId} items={COMPARISONS.map((c) => ({ key: c.id, label: c.title }))} />
          <h2 className="mt-6 font-display text-[19px] text-medical">{topic.title}</h2>
          <dl className="mt-2 flex flex-col gap-3 text-[13.5px] leading-relaxed text-slate-300">
            {([["What is the same", topic.same], ["Female", topic.female], ["Male", topic.male], ["Normal variation", topic.variation]] as const).map(([k, v]) => (
              <div key={k}>
                <dt className="text-[12px] text-slate-500">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {topic.measure && sizes?.every(Boolean) && (
            <table className="mt-4 w-full text-left text-[12.5px] text-slate-300">
              <caption className="pb-1.5 text-left text-[12px] text-slate-500">{topic.measure.label}: size in these two models only, in cm</caption>
              <thead className="text-[11.5px] text-slate-500">
                <tr>{["", "Width", "Height", "Depth"].map((h) => <th key={h} scope="col" className="py-1 font-normal">{h}</th>)}</tr>
              </thead>
              <tbody>
                {BODIES.map((v, i) => (
                  <tr key={v} className="border-t border-line">
                    <th scope="row" className="py-1.5 font-normal text-slate-400">{BODY_NAME[v]}</th>
                    {sizes[i]!.map((n, k) => <td key={k} className="font-mono">{n.toFixed(1)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="mt-5 text-[12px] text-slate-500">
            Sources:{" "}
            {topic.sources.map((s, i) => (
              <span key={s.url}>{i > 0 && "; "}<a className="underline hover:text-slate-300" href={s.url} target="_blank" rel="noreferrer">{s.title}</a></span>
            ))}
          </p>
          {BODIES.map((v) => (
            <p key={v} className="mt-2 text-[11px] leading-relaxed text-slate-500">
              {modelOf(v)?.attribution}. <a className="underline hover:text-slate-300" href={modelOf(v)?.licenseUrl} target="_blank" rel="noreferrer">License</a> <a className="underline hover:text-slate-300" href={modelOf(v)?.creditsUrl} target="_blank" rel="noreferrer">Credits</a>
            </p>
          ))}
        </aside>
      </main>
    </div>
  );
}
