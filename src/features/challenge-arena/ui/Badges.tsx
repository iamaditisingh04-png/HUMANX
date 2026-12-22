"use client";

import { motion } from "framer-motion";
import { Compass, Crosshair, Crown, Medal, Microscope, ScanSearch, Sprout, Timer, type LucideIcon } from "lucide-react";
import { ProgressBar } from "@/components/ui/feedback";
import { CheckDraw } from "@/components/ui/motion/numbers";
import { ease, spring } from "@/lib/motion";
import { BADGE, BADGES, type BadgeId } from "../achievements";
import type { ArenaRecord } from "../record";

const ICON: Record<BadgeId, LucideIcon> = {
  "first-discovery": ScanSearch,
  "organ-explorer": Compass,
  "anatomy-beginner": Sprout,
  "perfect-round": Crosshair,
  "speed-explorer": Timer,
  "pathology-investigator": Microscope,
  "system-specialist": Medal,
  "anatomy-master": Crown,
};

/** The medal's ring draws itself when `fresh`, and is only outlined while locked. */
function Seal({ id, won, fresh }: { id: BadgeId; won: boolean; fresh?: boolean }) {
  const Icon = ICON[id];
  return (
    <span className="relative grid h-14 w-14 shrink-0 place-items-center">
      <svg viewBox="0 0 56 56" aria-hidden className="absolute inset-0">
        <circle cx="28" cy="28" r="26" fill={won ? "rgba(56,191,199,0.14)" : "none"} stroke="rgba(214,230,240,0.18)" strokeWidth="1.5" strokeDasharray={won ? undefined : "3 5"} />
        {won && <motion.circle cx="28" cy="28" r="26" fill="none" stroke="#65d6e8" strokeWidth="2" strokeLinecap="round" initial={fresh ? { pathLength: 0 } : false} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease: ease.out, delay: 0.15 }} />}
      </svg>
      <motion.span initial={fresh ? { scale: 0.4, opacity: 0 } : false} animate={{ scale: 1, opacity: 1 }} transition={{ ...spring.soft, delay: 0.35 }} className={won ? "text-accent" : "text-slate-600"}>
        <Icon size={22} strokeWidth={1.5} aria-hidden />
      </motion.span>
    </span>
  );
}

/** Achievements won in one challenge, revealed one after another. */
export function NewBadges({ ids }: { ids: BadgeId[] }) {
  if (!ids.length) return null;
  return (
    <ul aria-label="Achievements unlocked" className="flex flex-col gap-3">
      {ids.map((id, i) => (
        <motion.li key={id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: ease.out, delay: 0.4 + i * 0.25 }} className="flex items-center gap-4 rounded-card bg-ink-850 p-4">
          <Seal id={id} won fresh />
          <div>
            <p className="flex items-center gap-2 font-display text-[17px] text-medical">
              {BADGE[id].title} <CheckDraw size={16} />
            </p>
            <p className="mt-0.5 text-[13px] text-slate-300">{BADGE[id].how}</p>
          </div>
        </motion.li>
      ))}
    </ul>
  );
}

export function BadgeList({ record }: { record: ArenaRecord }) {
  return (
    <ul className="divide-y divide-line">
      {BADGES.map((b) => {
        const at = record.badges[b.id];
        const now = Math.min(b.goal, b.progress(record));
        return (
          <li key={b.id} className="flex items-center gap-4 py-4">
            <Seal id={b.id} won={!!at} />
            <div className="min-w-0 flex-1">
              <p className={`flex items-center gap-2 text-[15px] ${at ? "text-medical" : "text-slate-200"}`}>
                {b.title}
                {at && <CheckDraw size={14} label="Unlocked" />}
              </p>
              <p className="mt-0.5 text-[13px] leading-snug text-slate-400">{b.how}</p>
              {at ? (
                <p className="mt-1 text-[12.5px] text-slate-500">Unlocked {new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}</p>
              ) : (
                <div className="mt-2 flex items-center gap-3">
                  <ProgressBar value={now} max={b.goal} label={`${b.title} progress`} className="max-w-40 flex-1" />
                  <span className="text-[12.5px] tabular-nums text-slate-400">
                    {now} of {b.goal}
                  </span>
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
