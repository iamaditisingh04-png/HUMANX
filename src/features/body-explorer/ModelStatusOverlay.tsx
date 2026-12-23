"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertOctagon } from "lucide-react";
import { useAnatomyStore } from "@/lib/store";

const mb = (n: number) => (n / 1_048_576).toFixed(1);

/** Loading progress (bytes) and fatal-error card, drawn over the viewport. */
export function ModelStatusOverlay() {
  const model = useAnatomyStore((s) => s.model);
  const { status, loadedBytes, totalBytes, active, error } = model;
  const pct = totalBytes > 0 ? Math.min(100, (loadedBytes / totalBytes) * 100) : null;

  return (
    <AnimatePresence>
      {status === "loading" && (
        <motion.div
          key="loading"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.04, filter: "blur(8px)", transition: { duration: 0.6 } }}
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute inset-0 grid place-items-center"
        >
          <div className="flex w-64 flex-col items-center gap-3 text-slate-400">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.16em]">Loading {active.label}</span>
            <span className="font-display text-[64px] font-light leading-none tracking-[-0.03em] text-medical tabular-nums">
              {pct === null ? "··" : Math.round(pct)}
              <span className="ml-1 text-[20px] text-slate-500">%</span>
            </span>
            <div className="relative h-px w-full overflow-visible bg-white/10">
              {pct === null ? (
                <div className="hx-skeleton absolute inset-0" />
              ) : (
                <div className="absolute inset-y-0 left-0 bg-gradient-to-r from-accent/30 to-cyan-200 transition-[width] duration-300" style={{ width: `${pct}%` }}>
                  <span className="absolute -right-1 -top-[3px] h-[7px] w-[7px] rounded-full bg-cyan-100 shadow-[0_0_12px_3px_rgba(101,214,232,0.7)]" />
                </div>
              )}
            </div>
            <span className="font-mono text-[10.5px] tracking-wider text-slate-500">
              {totalBytes > 0 ? `${mb(loadedBytes)} / ${mb(totalBytes)} MB` : loadedBytes > 0 ? `${mb(loadedBytes)} MB` : "Connecting…"}
            </span>
          </div>
        </motion.div>
      )}
      {status === "error" && (
        <motion.div key="error" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 grid place-items-center">
          <div role="alert" className="w-80 rounded-xl border border-red-400/30 bg-red-950/60 p-5 text-center text-sm text-red-100 backdrop-blur">
            <AlertOctagon className="mx-auto mb-2 text-red-300" size={20} />
            <p className="font-semibold">The 3D model could not be loaded</p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-red-100/90">Check your connection, then load it again. If it keeps failing, close other 3D tabs: the model needs graphics memory.</p>
            {error && <p className="mt-1 text-[11px] text-red-200/70">Details: {error}</p>}
            <button
              type="button"
              onClick={() => useAnatomyStore.getState().retryModel()}
              className="mt-3 rounded-md border border-red-300/30 px-3 py-1 text-xs hover:bg-red-400/10"
            >
              Load the model again
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
