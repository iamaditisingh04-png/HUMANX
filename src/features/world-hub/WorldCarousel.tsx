"use client";

import { ArrowRight, Lock } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { DepthCarousel } from "@/components/ui/motion/DepthCarousel";
import { WORLDS, type World } from "@/data/worlds";
import { useHubStore } from "./hubStore";
import { centerOf, StatusTag } from "./WorldIndex";

/** The seven worlds as swipeable cards for small screens (the desktop hub uses the expanding index). */
export function WorldCarousel({ onEnter }: { onEnter: (world: World, href: string, origin: [number, number]) => void }) {
  return (
    <section aria-labelledby="hx-worlds" className="-mx-5 sm:-mx-8">
      <h2 id="hx-worlds" className="mb-4 px-5 font-display text-[20px] text-medical sm:px-8">
        Choose a world
      </h2>
      <DepthCarousel
        items={WORLDS}
        keyOf={(w) => w.id}
        label="HUMANX worlds"
        cardWidth={288}
        onChange={(i) => useHubStore.getState().setHoveredWorld(WORLDS[i].id)}
        render={(w) => (
          <article className="flex h-[330px] select-none flex-col rounded-card border border-line bg-ink-900 p-5">
            <div className="flex items-center justify-between">
              <span className="text-[13px] tabular-nums text-slate-500">{w.index}</span>
              <StatusTag world={w} />
            </div>
            <h3 className="mt-5 font-display text-[24px] leading-tight" style={{ color: w.accent }}>
              {w.title}
            </h3>
            <p className="mt-2 text-[13.5px] leading-relaxed text-slate-200">{w.description}</p>
            <p className="mt-2 line-clamp-3 text-[12.5px] leading-relaxed text-slate-400">{w.today}</p>
            <div className="mt-auto pt-3">
              {w.entry ? (
                <Button variant="primary" full iconEnd={ArrowRight} onClick={(e) => onEnter(w, w.entry!.href, centerOf(e.currentTarget))}>
                  {w.entry.label}
                </Button>
              ) : (
                <p className="flex items-center gap-2 text-[13px] text-slate-400">
                  <Lock size={14} aria-hidden /> Not open yet
                </p>
              )}
            </div>
          </article>
        )}
      />
    </section>
  );
}
