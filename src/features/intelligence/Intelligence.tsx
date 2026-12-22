"use client";

import { useEffect, useRef, useState } from "react";
import { GraduationCap, ListChecks, MessageCircle, NotebookPen, PanelLeft, Plus, Trash2, X } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { Button } from "@/components/ui/Button";
import { confirmAction } from "@/components/ui/confirm";
import { Expandable } from "@/components/ui/Expandable";
import { TextDecode } from "@/components/ui/motion/numbers";
import { Pills } from "@/components/ui/Pills";
import { toast } from "@/components/ui/toast";
import { getTopic, type TopicKey } from "@/data/topics";
import { useBackend } from "@/features/ai-tutor/ask";
import { LevelPicker, ModeBadge } from "@/features/ai-tutor/TutorPanel";
import { activeConversation, useTutorStore } from "@/features/ai-tutor/tutorStore";
import { LEVELS } from "@/features/ai-tutor/types";
import { Conversation } from "@/features/ai-tutor/ui/Conversation";
import { IntelligenceMark } from "@/features/ai-tutor/ui/IntelligenceMark";
import { contextLabel, useTutorContext } from "@/features/ai-tutor/useTutorContext";
import { useVoice } from "@/features/ai-tutor/voice";
import { useLearningStore } from "@/features/learning/learningStore";
import { LearnView } from "@/features/learning/ui/LearnView";
import { NotesView } from "@/features/learning/ui/NotesView";
import { QuizView } from "@/features/learning/ui/QuizView";
import { TopicPicker } from "@/features/learning/ui/TopicPicker";

type Tab = "ask" | "learn" | "quiz" | "notes";
const TABS = [
  { key: "ask" as const, icon: MessageCircle, text: "Ask" },
  { key: "learn" as const, icon: GraduationCap, text: "Learn" },
  { key: "quiz" as const, icon: ListChecks, text: "Quiz" },
  { key: "notes" as const, icon: NotebookPen, text: "Notes" },
];
const isTab = (v: string | null): v is Tab => TABS.some((t) => t.key === v);

function History({ onOpen }: { onOpen?: () => void }) {
  const conversations = useTutorStore((s) => s.conversations);
  const activeId = useTutorStore((s) => s.activeId);
  const { startNew, openConversation, remove, clear } = useTutorStore.getState();
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Button
        icon={Plus}
        full
        onClick={() => {
          startNew();
          onOpen?.();
        }}
      >
        New conversation
      </Button>
      <h2 className="mb-1 mt-5 text-[13px] font-medium text-slate-300">Conversations</h2>
      {conversations.length === 0 ? (
        <p className="text-[13px] leading-relaxed text-slate-500">Your questions are kept here until you close this tab.</p>
      ) : (
        <>
          <ul className="thin-scroll -mx-2 min-h-0 flex-1 overflow-y-auto">
            {conversations.map((c) => (
              <li key={c.id} className={`group flex items-center rounded-control ${c.id === activeId ? "bg-white/[0.06]" : "hover:bg-white/[0.03]"}`}>
                <button
                  type="button"
                  aria-current={c.id === activeId || undefined}
                  onClick={() => {
                    openConversation(c.id);
                    onOpen?.();
                  }}
                  className={`min-h-10 min-w-0 flex-1 truncate px-2 text-left text-[13px] ${c.id === activeId ? "text-slate-50" : "text-slate-400 hover:text-slate-100"}`}
                >
                  {c.title}
                </button>
                <button
                  type="button"
                  aria-label={`Delete conversation: ${c.title}`}
                  onClick={() => toast("Conversation deleted", { action: { label: "Undo", run: remove(c.id) } })}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-control text-slate-500 opacity-60 hover:text-slate-100 focus-visible:opacity-100 group-hover:opacity-100"
                >
                  <X size={13} />
                </button>
              </li>
            ))}
          </ul>
          <Button
            size="sm"
            variant="ghost"
            icon={Trash2}
            className="mt-2 self-start"
            onClick={async () => {
              const n = conversations.length;
              if (n > 1 && !(await confirmAction({ title: "Delete all conversations?", body: `${n} conversations are removed from this browser. Notes you saved from them stay.`, confirm: "Delete all", cancel: "Keep them" }))) return;
              toast("Conversations deleted", { action: { label: "Undo", run: clear() } });
            }}
          >
            Delete all
          </Button>
        </>
      )}
    </div>
  );
}

function Settings() {
  const keep = useTutorStore((s) => s.keep);
  const level = useLearningStore((s) => s.level);
  const focus = useTutorStore((s) => s.focus);
  const backend = useBackend((s) => s.backend);
  const view = useTutorContext();
  const [choosing, setChoosing] = useState(false);
  const { setFocus, setKeep } = useTutorStore.getState();
  const about = contextLabel(view);
  return (
    <div className="flex flex-col gap-6">
      <section>
        <h2 className="mb-2 text-[13px] font-medium text-slate-300">Explanation level</h2>
        <LevelPicker />
        <p className="mt-1.5 text-[12.5px] text-slate-500">{LEVELS.find((l) => l.key === level)?.about}</p>
      </section>
      <section>
        <h2 className="mb-1 text-[13px] font-medium text-slate-300">Topic of your questions</h2>
        <p className="text-[14px] text-medical">{about ? <TextDecode text={about} /> : "Any topic"}</p>
        {about && !focus && <p className="mt-0.5 text-[12.5px] text-slate-500">The last structure you selected in 3D.</p>}
        <div className="mt-2 flex gap-2">
          <Button size="sm" onClick={() => setChoosing(!choosing)}>
            {choosing ? "Close topics" : "Choose a topic"}
          </Button>
          {focus && (
            <Button size="sm" variant="ghost" onClick={() => setFocus(null)}>
              Remove
            </Button>
          )}
        </div>
        {choosing && (
          <div className="mt-4">
            <TopicPicker
              label="Find a topic"
              chosen={(k) => k === focus}
              onPick={(k) => {
                setFocus(k === focus ? null : k);
                setChoosing(false);
              }}
            />
          </div>
        )}
      </section>
      <div className="border-b border-line">
        {backend.status === "demo" && (
          <Expandable title="Demo mode" defaultOpen>
            <p className="text-[13px] leading-relaxed text-slate-400">{backend.reason} Answers are put together from HUMANX’s own sourced content by fixed rules, so many questions have no answer here. Add an Anthropic API key on the server to turn on AI answers.</p>
          </Expandable>
        )}
        <Expandable title="Privacy" defaultOpen={false}>
          <div className="flex flex-col gap-2.5 text-[13px] leading-relaxed text-slate-400">
            {backend.status === "live" ? (
              <p>Each question goes to the AI provider (Anthropic) with the last few messages, your level, and the structure or condition you are viewing. Notes, progress and quiz results are not sent.</p>
            ) : (
              <p>In demo mode your questions stay in this browser.</p>
            )}
            <p>Please don’t type personal health information.</p>
            <label className="flex cursor-pointer items-start gap-2.5 text-slate-200">
              <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="mt-1 h-4 w-4 accent-[#9386d8]" />
              <span>
                Keep conversations on this device
                <span className="block text-[12.5px] text-slate-500">Off: they are deleted when you close the tab.</span>
              </span>
            </label>
          </div>
        </Expandable>
      </div>
    </div>
  );
}

export function Intelligence() {
  const [tab, setTabState] = useState<Tab>("ask");
  const [drawer, setDrawer] = useState(false);
  const quiz = useTutorStore((s) => s.quiz);
  const speaking = useVoice((s) => !!s.speaking && !s.speaking.paused);
  const listening = useVoice((s) => s.mic === "listening");
  const status = useTutorStore((s) => activeConversation(s)?.messages.at(-1)?.status);
  const view = useTutorContext();
  const scroller = useRef<HTMLDivElement>(null);

  const setTab = (next: Tab) => {
    setTabState(next);
    const url = new URL(window.location.href);
    if (next === "ask") url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url);
    scroller.current?.scrollTo({ top: 0 });
  };
  // ?tab= and ?topic= are read once, so no Suspense boundary is needed for useSearchParams.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const wanted = q.get("tab");
    if (isTab(wanted)) setTabState(wanted);
    const topic = getTopic(q.get("topic"));
    if (topic) useTutorStore.getState().setFocus(topic.key);
  }, []);
  // "Quiz me" from an answer or from progress opens the quiz tab.
  const shownQuiz = useRef<number | null>(null);
  useEffect(() => {
    if (quiz && quiz.key !== shownQuiz.current) setTab("quiz");
    shownQuiz.current = quiz?.key ?? null;
  }, [quiz]);

  const askAbout = (key: TopicKey) => {
    useTutorStore.getState().setFocus(key);
    useTutorStore.getState().startNew();
    setTab("ask");
  };
  const state = listening ? "listening" : status === "thinking" || status === "writing" ? "thinking" : speaking ? "speaking" : "idle";

  return (
    <div className="flex h-screen flex-col bg-ink-950">
      <TopNav />
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-line px-4 py-2.5 sm:px-6">
        <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
          <h1 className="flex items-center gap-2.5 font-display text-[17px] text-medical">
            <IntelligenceMark state={state} size={26} />
            <span className="hidden sm:inline">HUMANX Intelligence</span>
            <span className="sm:hidden">Intelligence</span>
            <ModeBadge />
          </h1>
          {tab === "ask" && (
            <span className="lg:hidden">
              <Button size="sm" icon={PanelLeft} onClick={() => setDrawer(!drawer)} aria-label={drawer ? "Close history and settings" : "Open history and settings"}>
                {drawer ? "Close" : "Options"}
              </Button>
            </span>
          )}
        </div>
        <div className="flex w-full items-center sm:w-auto">
          <Pills
            kind="tabs"
            label="Intelligence sections"
            panelId="hx-intelligence"
            value={tab}
            onChange={setTab}
            items={TABS.map(({ key, icon: Icon, text }) => ({
              key,
              label: (
                <>
                  <Icon size={14} aria-hidden /> {text}
                </>
              ),
            }))}
            className="min-w-0 flex-1 sm:flex-none"
          />
        </div>
      </div>
      <main id="hx-intelligence" role="tabpanel" aria-label={TABS.find((t) => t.key === tab)?.text} className="flex min-h-0 flex-1">
        {tab === "ask" ? (
          <>
            <aside aria-label="Conversations" className="hidden w-[248px] shrink-0 flex-col border-r border-line p-4 lg:flex">
              <History />
            </aside>
            {drawer ? (
              <div className="thin-scroll flex-1 overflow-y-auto p-4 lg:hidden">
                <Settings />
                <div className="mt-8 flex">
                  <History onOpen={() => setDrawer(false)} />
                </div>
              </div>
            ) : null}
            <div className={`min-w-0 flex-1 flex-col ${drawer ? "hidden lg:flex" : "flex"}`}>
              <Conversation view={view} wide />
            </div>
            <aside aria-label="Settings" className="thin-scroll hidden w-[300px] shrink-0 overflow-y-auto border-l border-line p-4 lg:block">
              <Settings />
            </aside>
          </>
        ) : (
          <div ref={scroller} className="thin-scroll flex-1 overflow-y-auto px-4 py-8 sm:px-6">
            <div className="mx-auto max-w-[1040px]">{tab === "learn" ? <LearnView onAsk={askAbout} onNotes={() => setTab("notes")} /> : tab === "quiz" ? <QuizView /> : <NotesView />}</div>
          </div>
        )}
      </main>
    </div>
  );
}
