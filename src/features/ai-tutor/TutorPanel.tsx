"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Maximize2, SquarePen, X } from "lucide-react";
import { IconButton } from "@/components/ui/IconButton";
import { Pills } from "@/components/ui/Pills";
import { useLearningStore } from "@/features/learning/learningStore";
import { QuizRunner } from "@/features/learning/ui/QuizRunner";
import { useBackend } from "./ask";
import { useTutorStore } from "./tutorStore";
import { LEVELS } from "./types";
import { Conversation } from "./ui/Conversation";
import { IntelligenceMark } from "./ui/IntelligenceMark";
import { contextLabel, useTutorContext } from "./useTutorContext";

export function ModeBadge() {
  const backend = useBackend((s) => s.backend);
  if (backend.status === "checking") return null;
  const live = backend.status === "live";
  return <span className={`rounded-xs px-1.5 py-0.5 text-[11.5px] ${live ? "bg-violet-soft text-violet-bright" : "bg-warning/10 text-amber-200"}`}>{live ? "Live AI" : "Demo, not AI"}</span>;
}

export function LevelPicker({ className }: { className?: string }) {
  const level = useLearningStore((s) => s.level);
  return <Pills label="Explanation level" value={level} onChange={useLearningStore.getState().setLevel} items={LEVELS.map((l) => ({ key: l.key, label: l.label, title: l.about }))} className={className} />;
}

/** HUMANX Intelligence beside whatever the student is studying. The Intelligence page has it full size. */
export function TutorPanel() {
  const path = usePathname();
  const open = useTutorStore((s) => s.open);
  return <AnimatePresence>{open && path !== "/intelligence" && <TutorPanelBody />}</AnimatePresence>;
}

/** The panel itself; loaded on first open through TutorDock, so pages don't carry the tutor until it's used. */
export function TutorPanelBody() {
  const { setOpen, setQuiz, startNew } = useTutorStore.getState();
  const quiz = useTutorStore((s) => s.quiz);
  const started = useTutorStore((s) => s.activeId !== null);
  const view = useTutorContext();
  const about = contextLabel(view);
  const ref = useRef<HTMLElement>(null);

  // Focus moves in when the panel opens and back to where it was when it closes.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);

  return (
    <motion.aside
      ref={ref}
      tabIndex={-1}
      initial={{ x: 40, opacity: 0, clipPath: "inset(0 0 0 100%)" }}
      animate={{ x: 0, opacity: 1, clipPath: "inset(0 0 0 0%)" }}
      exit={{ x: 24, opacity: 0, clipPath: "inset(0 0 0 100%)" }}
      transition={{ type: "spring", stiffness: 260, damping: 32, mass: 0.9 }}
      aria-label="HUMANX Intelligence"
      role="dialog"
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        setOpen(false);
      }}
      className="fixed bottom-0 right-0 top-11 z-40 flex w-full flex-col border-l border-line-strong bg-ink-900/[0.97] shadow-overlay outline-none backdrop-blur sm:w-[420px]"
    >
      <header className="flex items-center justify-between gap-2 border-b border-line py-2 pl-4 pr-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <IntelligenceMark size={24} />
          <h2 className="truncate font-display text-[15px] text-medical">HUMANX Intelligence</h2>
          <ModeBadge />
        </div>
        <div className="flex shrink-0 items-center">
          {started && !quiz && <IconButton icon={SquarePen} label="New conversation" onClick={startNew} />}
          <Link href="/intelligence" aria-label="Open the full Intelligence page" title="Open the full Intelligence page" className="hidden h-8 w-8 place-items-center rounded-control text-slate-500 hover:bg-white/5 hover:text-slate-200 sm:grid">
            <Maximize2 size={14} />
          </Link>
          <IconButton icon={X} label="Close HUMANX Intelligence" onClick={() => setOpen(false)} />
        </div>
      </header>
      {quiz ? (
        <div className="thin-scroll min-h-0 flex-1 overflow-y-auto p-4">
          <QuizRunner key={quiz.key} topic={quiz.topic} onClose={() => setQuiz(null)} closeLabel="Back to chat" />
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-2 border-b border-line px-4 py-2.5">
            {about && (
              <p className="text-[12.5px] text-slate-400">
                Viewing <span className="text-slate-100">{about}</span>
              </p>
            )}
            <LevelPicker />
          </div>
          <Conversation view={view} />
        </>
      )}
    </motion.aside>
  );
}
