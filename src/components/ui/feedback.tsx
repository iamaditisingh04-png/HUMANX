"use client";

import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { AlertTriangle, RotateCw, type LucideIcon } from "lucide-react";
import { ease } from "@/lib/motion";
import { Button } from "./Button";

/** Nothing here yet: says what would appear and gives the next step. */
export function EmptyState({ icon: Icon, title, children, action }: { icon?: LucideIcon; title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 py-4">
      {Icon && <Icon size={18} aria-hidden className="mb-1 text-slate-500" />}
      <p className="text-[14px] font-medium text-slate-100">{title}</p>
      {children && <div className="measure text-[13px] leading-relaxed text-slate-400">{children}</div>}
      {action && <div className="mt-2 flex flex-wrap gap-2">{action}</div>}
    </div>
  );
}

/** What failed, what the student can do about it, and a retry. */
export function ErrorNotice({ what, fix, onRetry, children }: { what: string; fix: string; onRetry?: () => void; children?: React.ReactNode }) {
  return (
    <div role="alert" className="rounded-control border border-error/35 bg-error/[0.06] p-3">
      <p className="flex items-start gap-2 text-[13px] text-red-100">
        <AlertTriangle size={14} aria-hidden className="mt-0.5 shrink-0 text-error" /> {what}
      </p>
      <p className="mt-1 pl-[22px] text-[12.5px] leading-relaxed text-slate-300">{fix}</p>
      {(onRetry || children) && (
        <div className="mt-2.5 flex flex-wrap items-center gap-3 pl-[22px]">
          {onRetry && (
            <Button size="sm" icon={RotateCw} onClick={onRetry}>
              Try again
            </Button>
          )}
          {children}
        </div>
      )}
    </div>
  );
}

export function ProgressBar({ value, max, label, className = "" }: { value: number; max: number; label: string; className?: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className={`h-[4px] overflow-hidden rounded-full bg-white/[0.08] ${className}`}>
      <motion.div
        className="h-full rounded-full bg-accent-strong"
        initial={false}
        animate={{ width: `${max ? (value / max) * 100 : 0}%` }}
        transition={{ duration: 0.5, ease: ease.out }}
      />
    </div>
  );
}

/** One segment per step. Clickable when the learner may jump around. */
export function StepProgress({ steps, current, onJump, label }: { steps: readonly string[]; current: number; onJump?: (i: number) => void; label: string }) {
  return (
    <div
      className="flex gap-1"
      role="progressbar"
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={steps.length}
      aria-valuenow={current + 1}
      aria-valuetext={`Step ${current + 1} of ${steps.length}: ${steps[current]}`}
    >
      {steps.map((s, i) => {
        const bar = (
          <span className="block h-[4px] w-full overflow-hidden rounded-full bg-white/10 transition-colors group-hover:bg-white/25">
            <motion.span
              className={`block h-full origin-left rounded-full ${i === current ? "bg-accent" : "bg-accent-strong/70"}`}
              initial={false}
              animate={{ scaleX: i <= current ? 1 : 0 }}
              transition={{ duration: 0.4, ease: ease.out }}
            />
          </span>
        );
        // Pointer shortcut only: keyboard users have Back/Next and the arrow keys.
        return onJump ? (
          <button key={`${s}-${i}`} type="button" tabIndex={-1} aria-hidden title={s} onClick={() => onJump(i)} className="group flex-1 py-1.5">
            {bar}
          </button>
        ) : (
          <span key={`${s}-${i}`} className="flex-1 py-1.5">
            {bar}
          </span>
        );
      })}
    </div>
  );
}

export function SkeletonText({ rows = 3 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex flex-col gap-1.5">
          <div className="hx-skeleton h-2.5 w-2/5 rounded-xs" />
          <div className="hx-skeleton h-2 w-full rounded-xs" />
          <div className="hx-skeleton h-2 w-4/5 rounded-xs" />
        </div>
      ))}
    </div>
  );
}

/** Skeleton handoff: the placeholder fades out while the content resolves out of a soft blur in its place. */
export function SkeletonHandoff({ loading, rows, children }: { loading: boolean; rows?: number; children: React.ReactNode }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      {loading ? (
        <motion.div key="skeleton" exit={{ opacity: 0, transition: { duration: 0.14 } }}>
          <SkeletonText rows={rows} />
        </motion.div>
      ) : (
        <motion.div key="content" initial={{ opacity: 0, filter: "blur(4px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} transition={{ duration: 0.32, ease: ease.out }}>
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * A feature that needs accounts, on a HUMANX site where accounts are not switched on. Says what still
 * works without one, and keeps the operator's setup hint separate from the student's message.
 */
export function AccountsOff({ icon, title, why }: { icon?: LucideIcon; title: string; why: string }) {
  return (
    <EmptyState
      icon={icon}
      title={title}
      action={
        <>
          <Link href="/explorer" className="inline-flex h-9 items-center rounded-control border border-line-strong px-3 text-[12.5px] text-slate-200 hover:border-accent/50">
            Open the Body Explorer
          </Link>
          <Link href="/arena" className="inline-flex h-9 items-center rounded-control border border-line-strong px-3 text-[12.5px] text-slate-200 hover:border-accent/50">
            Try the Challenge Arena
          </Link>
        </>
      }
    >
      <p>{why} Accounts aren&apos;t switched on for this HUMANX site, so this part is unavailable. Everything else works without an account, and your progress is kept in this browser.</p>
      <p className="mt-2 text-[12px] text-slate-500">Running HUMANX yourself? &ldquo;Setting up accounts&rdquo; in the README explains how to connect them.</p>
    </EmptyState>
  );
}
