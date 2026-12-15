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
          exit={{ opacity: 0 }}
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute inset-0 grid place-items-center"
        >
          <div className="flex w-60 flex-col items-center gap-3 font-mono text-[11px] tracking-[0.2em] text-slate-400">
            <span>LOADING {active.label.toUpperCase()}</span>
            <div className="h-px w-full overflow-hidden bg-white/10">
              <div
                className={`h-px bg-accent transition-[width] duration-200 ${pct === null ? "w-1/3 animate-pulse" : ""}`}
                style={pct === null ? undefined : { width: `${pct}%` }}
              />
            </div>
            <span className="tracking-wider text-slate-400">
              {totalBytes > 0 ? `${mb(loadedBytes)} / ${mb(totalBytes)} MB` : loadedBytes > 0 ? `${mb(loadedBytes)} MB` : "Connecting…"}
            </span>
          </div>
        </motion.div>
      )}
      {status === "error" && (
        <motion.div key="error" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 grid place-items-center">
          <div role="alert" className="w-80 rounded-xl border border-red-400/30 bg-red-950/60 p-5 text-center text-sm text-red-100 backdrop-blur">
            <AlertOctagon className="mx-auto mb-2 text-red-300" size={20} />
            <p className="font-semibold">No anatomical model could be loaded</p>
            <p className="mt-1 text-xs text-red-200/70">{error}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-3 rounded-md border border-red-300/30 px-3 py-1 text-xs hover:bg-red-400/10"
            >
              Retry
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
