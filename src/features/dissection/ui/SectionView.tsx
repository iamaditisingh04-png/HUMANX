"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { ORGANS } from "@/data/organs";
import { SYSTEM_BY_ID } from "@/data/systems";
import { useAnatomyStore } from "@/lib/store";
import type { Axis } from "../labStore";
import { useSectionStore } from "../scene/sectionStore";
import { structureAtPixel } from "../scene/slicer";

/** Edge letters: A anterior, P posterior, S superior, I inferior, R/L the body's right and left. */
const EDGES: Record<Axis, { top: string; bottom: string; left: string; right: string; convention: string }> = {
  axial: { top: "A", bottom: "P", left: "R", right: "L", convention: "Axial section, seen from below as in clinical imaging" },
  coronal: { top: "S", bottom: "I", left: "R", right: "L", convention: "Coronal section, seen from the front" },
  sagittal: { top: "S", bottom: "I", left: "A", right: "P", convention: "Sagittal section, seen from the body's left" },
};

/** The computed section as a flat image: hover names a structure, click selects it. */
export function SectionView() {
  const section = useSectionStore((s) => s.section);
  const selectedId = useAnatomyStore((s) => s.selectedId);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [over, setOver] = useState<string | null>(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el || !section) return;
    const full = document.createElement("canvas");
    full.width = section.width;
    full.height = section.height;
    full.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(section.pixels), section.width, section.height), 0, 0);
    // Scale down with smoothing, or thin outlines such as the skin break up into dots.
    const scale = Math.min(1, 640 / Math.max(section.width, section.height));
    el.width = Math.round(section.width * scale);
    el.height = Math.round(section.height * scale);
    const g = el.getContext("2d");
    if (!g) return;
    g.imageSmoothingQuality = "high";
    g.drawImage(full, 0, 0, el.width, el.height);
  }, [section]);

  if (!section) return null;
  const e = EDGES[section.axis];
  const at = (ev: PointerEvent<HTMLCanvasElement>) => {
    const r = ev.currentTarget.getBoundingClientRect();
    // The image is stored bottom row first and flipped by CSS.
    return structureAtPixel(section, Math.floor(((ev.clientX - r.left) / r.width) * section.width), Math.floor((1 - (ev.clientY - r.top) / r.height) * section.height));
  };
  const edge = "absolute font-mono text-[10.5px] text-slate-400";

  return (
    <figure className="pointer-events-auto rounded-card border border-line bg-ink-950/90 p-3 backdrop-blur-md">
      <div className="relative mx-auto w-fit px-4 py-3.5">
        <canvas
          ref={canvas}
          role="img"
          aria-label={`${e.convention}. Structures cut: ${section.ids.map((id) => ORGANS[id]?.name ?? id).join(", ") || "none"}.`}
          onPointerMove={(ev) => setOver(at(ev))}
          onPointerLeave={() => setOver(null)}
          onPointerDown={(ev) => {
            const id = at(ev);
            if (id) useAnatomyStore.getState().select(id);
          }}
          className={`block max-w-full -scale-y-100 ${section.axis === "axial" ? "w-[220px]" : "h-[290px]"} ${over ? "cursor-pointer" : ""}`}
        />
        <span className={`${edge} left-1/2 top-0 -translate-x-1/2`}>{e.top}</span>
        <span className={`${edge} bottom-0 left-1/2 -translate-x-1/2`}>{e.bottom}</span>
        <span className={`${edge} left-0 top-1/2 -translate-y-1/2`}>{e.left}</span>
        <span className={`${edge} right-0 top-1/2 -translate-y-1/2`}>{e.right}</span>
      </div>
      <figcaption className="mt-1 w-[252px] max-w-full">
        <p className="h-4 truncate text-center text-[12px] text-slate-100">{over ? ORGANS[over]?.name : ""}</p>
        <p className="mt-1 text-[10.5px] leading-snug text-slate-500">{e.convention}. Empty areas are tissue the model does not contain.</p>
        <ul className="thin-scroll mt-2 flex max-h-[84px] flex-wrap gap-1 overflow-y-auto" aria-label="Structures in this section">
          {section.ids.map((id) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => useAnatomyStore.getState().select(id)}
                className={`flex items-center gap-1.5 rounded-control border px-1.5 py-0.5 text-[10.5px] ${selectedId === id ? "border-accent/60 text-cyan-50" : "border-line text-slate-400 hover:text-slate-100"}`}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: SYSTEM_BY_ID[ORGANS[id]?.system]?.color }} />
                {ORGANS[id]?.name ?? id}
              </button>
            </li>
          ))}
        </ul>
      </figcaption>
    </figure>
  );
}
