import Link from "next/link";
import { LayoutGrid } from "lucide-react";

/** A full-page message with a way forward: used by the 404 and error pages. */
export function RecoveryScreen({ kicker, title, body, action, detail }: { kicker: string; title: string; body: string; action?: React.ReactNode; detail?: string | null }) {
  return (
    <main id="main" className="grid min-h-screen place-items-center bg-ink-950 px-6">
      <div className="w-full max-w-md">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-cyan-200/70">{kicker}</p>
        <h1 className="mt-3 font-display text-[32px] font-light leading-tight text-slate-50">{title}</h1>
        <p className="mt-3 text-[14px] leading-relaxed text-slate-400">{body}</p>
        <div className="mt-7 flex flex-wrap items-center gap-3">
          {action}
          <Link href="/" className="inline-flex h-10 items-center gap-2 rounded-control border border-line-strong px-4 text-[13px] text-slate-200 transition-colors hover:border-accent/50 hover:text-slate-50">
            <LayoutGrid size={14} aria-hidden />
            Back to the World Hub
          </Link>
        </div>
        {detail && <p className="mt-6 font-mono text-[11px] text-slate-600">Reference: {detail}</p>}
      </div>
    </main>
  );
}
