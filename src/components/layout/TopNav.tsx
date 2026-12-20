"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { GraduationCap, LayoutGrid, Tag } from "lucide-react";
import { PulseRing, usePulseKey } from "@/components/ui/motion/Pulse";
import { spring } from "@/lib/motion";
import { useAnatomyStore } from "@/lib/store";
import { useTutorStore } from "@/features/ai-tutor/tutorStore";
import { TutorPanel } from "@/features/ai-tutor/TutorPanel";
import { GlobalSearch } from "./GlobalSearch";

const NAV: { label: string; href: string }[] = [
  { label: "Explorer", href: "/explorer" },
  { label: "Journey", href: "/tour" },
  { label: "Living", href: "/living" },
  { label: "Dissection", href: "/dissection" },
  { label: "Pathology", href: "/diseases" },
  { label: "Library", href: "/library" },
];

/** Which world each page belongs to, so the header always says where you are. */
const WORLD_OF: Record<string, { index: string; title: string }> = {
  "/explorer": { index: "01", title: "Body Explorer" },
  "/tour": { index: "01", title: "Body Explorer" },
  "/living": { index: "02", title: "Living Human" },
  "/dissection": { index: "03", title: "Dissection Lab" },
  "/diseases": { index: "04", title: "Pathology Lab" },
  "/library": { index: "05", title: "HUMANX Intelligence" },
};

function ToggleChip({ active, onClick, icon: Icon, label, ai }: { active: boolean; onClick: () => void; icon: typeof Tag; label: string; ai?: boolean }) {
  const pulse = usePulseKey(active);
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      whileTap={{ scale: 0.92 }}
      transition={spring.snap}
      className={`relative flex h-8 items-center gap-1.5 rounded-control border px-2.5 font-mono text-[10.5px] uppercase tracking-[0.12em] transition-colors duration-200 ${
        active ? (ai ? "border-violet/60 bg-violet-soft text-slate-50" : "border-accent-strong/50 bg-accent-soft text-slate-100") : "border-line text-slate-500 hover:border-line-strong hover:text-slate-300"
      }`}
    >
      <Icon size={12} strokeWidth={1.75} />
      {label}
      <PulseRing trigger={pulse} className="rounded-control" />
    </motion.button>
  );
}

export function TopNav() {
  const pathname = usePathname();
  const model = useAnatomyStore((s) => s.model);
  const showLabels = useAnatomyStore((s) => s.showLabels);
  const { toggleLabels } = useAnatomyStore.getState();
  const tutorOpen = useTutorStore((s) => s.open);
  const [hovered, setHovered] = useState<string | null>(null);
  const dot = model.status === "loading" ? "bg-slate-400 animate-pulse" : model.active.isPlaceholder ? "bg-amber-400" : "bg-emerald-400/80";

  return (
    <>
    <header className="relative z-20 flex h-11 shrink-0 items-center justify-between gap-2 border-b border-line bg-ink-950 px-3 sm:px-4">
      <div className="flex min-w-0 items-center gap-3 sm:gap-6">
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            aria-label="Back to the HUMANX World Hub"
            title="World Hub"
            className="group flex items-center gap-2 rounded-control py-1 pr-1 transition-colors"
          >
            <span className="grid h-7 w-7 place-items-center rounded-control border border-line text-slate-400 transition-colors group-hover:border-accent/50 group-hover:text-cyan-100">
              <LayoutGrid size={13} strokeWidth={1.75} />
            </span>
            <span className="font-display text-[14px] font-semibold tracking-[0.16em] text-slate-100 sm:tracking-[0.32em]">HUMANX</span>
          </Link>
          {WORLD_OF[pathname] && (
            <span className="hidden items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.18em] text-slate-500 xl:flex">
              <span className="text-slate-700">/</span>
              <span className="tabular-nums text-cyan-200/70">{WORLD_OF[pathname].index}</span>
              {WORLD_OF[pathname].title}
            </span>
          )}
        </div>
        <nav className="no-scrollbar flex h-11 min-w-0 items-stretch overflow-x-auto" aria-label="Primary" onPointerLeave={() => setHovered(null)}>
          {NAV.map((n) => {
            const active = n.href === pathname;
            const cls = "relative flex shrink-0 items-center px-2.5 text-[12.5px] transition-colors sm:px-3";
            return (
              <Link
                key={n.label}
                href={n.href}
                aria-current={active ? "page" : undefined}
                onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(n.href)}
                className={`${cls} ${
                  active
                    ? "text-slate-100 after:absolute after:inset-x-3 after:bottom-0 after:h-[2px] after:rounded-full after:bg-accent-strong"
                    : "text-slate-400 hover:text-slate-100"
                }`}
              >
                {/* Tap pill glide: one pill follows the pointer along the bar. */}
                {hovered === n.href && <motion.span layoutId="hx-nav-pill" transition={spring.soft} className="absolute inset-x-0 inset-y-2 rounded-control bg-white/[0.06]" />}
                <span className="relative">{n.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <GlobalSearch />
        <ToggleChip active={tutorOpen} onClick={() => useTutorStore.getState().setOpen(!tutorOpen)} icon={GraduationCap} label="Tutor" ai />
        <span className="hidden sm:contents">
          <ToggleChip active={showLabels} onClick={toggleLabels} icon={Tag} label="Labels" />
        </span>
        {(pathname === "/explorer" || pathname === "/tour" || pathname === "/diseases" || pathname === "/living" || pathname === "/dissection") && <div className="ml-2 hidden xl:flex items-center gap-2 border-l border-line pl-3 font-mono text-[10.5px] uppercase tracking-[0.12em] text-slate-500">
          <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
          {model.status === "loading" ? "Loading" : model.active.label}
        </div>}
      </div>
    </header>
    <TutorPanel />
    </>
  );
}
