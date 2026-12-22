"use client";

import { Button } from "@/components/ui/Button";
import { confirmAction } from "@/components/ui/confirm";
import { Expandable } from "@/components/ui/Expandable";
import { EmptyState, ProgressBar } from "@/components/ui/feedback";
import { CheckDraw, Odometer } from "@/components/ui/motion/numbers";
import { toast } from "@/components/ui/toast";
import { useArenaStore } from "../arenaStore";
import { BADGE, type BadgeId } from "../achievements";
import { BANK } from "../bank/all";
import type { Setup } from "../engine";
import { XP_RULES } from "../scoring";
import { byCategory, bySystem, ENOUGH, missed, overview, streak, type Tally } from "../stats";
import { levelLabel, runTitle } from "./RunView";

const minutes = (ms: number) => (ms < 60_000 ? "Under 1 min" : ms < 3_600_000 ? `${Math.round(ms / 60_000)} min` : `${Math.floor(ms / 3_600_000)} h ${Math.round((ms % 3_600_000) / 60_000)} min`);

function Coverage({ rows, label }: { rows: Tally[]; label: string }) {
  return (
    <table className="w-full text-[13px]">
      <caption className="sr-only">{label}</caption>
      <thead className="text-left text-[12.5px] text-slate-400">
        <tr>
          <th scope="col" className="py-2 font-normal">{label}</th>
          <th scope="col" className="w-[38%] py-2 font-normal">Answered right</th>
          <th scope="col" className="w-20 py-2 text-right font-normal">Accuracy</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line border-t border-line">
        {rows.map((r) => (
          <tr key={r.key}>
            <th scope="row" className="py-2.5 pr-3 text-left font-normal text-slate-100">
              <span className="flex items-center gap-1.5">
                {r.label} {r.known === r.size && <CheckDraw size={13} label="Complete" />}
              </span>
            </th>
            <td className="py-2.5">
              <span className="text-[12.5px] tabular-nums text-slate-400">
                {r.known} of {r.size}
              </span>
              <ProgressBar value={r.known} max={r.size} label={`${r.label}: questions answered right`} className="mt-1" />
            </td>
            <td className="py-2.5 text-right tabular-nums text-slate-200">{r.accuracy === null ? <span className="text-slate-500">None yet</span> : `${r.accuracy}%`}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function ProgressView({ onOpenAttempt, onStart }: { onOpenAttempt: (id: string) => void; onStart: (s: Setup) => void }) {
  const s = useArenaStore();
  const o = overview(s);
  const again = missed(s);
  const recent = Object.entries(s.badges).sort((a, b) => b[1] - a[1]).slice(0, 3) as [BadgeId, number][];
  const days = streak(s.days, new Date());
  const names = (list: Tally[]) => list.map((x) => `${x.label} (${x.accuracy}%)`).join(", ");

  return (
    <div className="flex flex-col gap-9">
      {o.answers === 0 ? (
        <EmptyState title="Nothing recorded yet">Play a challenge and your accuracy, time and strongest systems appear here. Only what you really do is counted.</EmptyState>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3">
            {[
              { label: "Accuracy", value: <Odometer value={o.accuracy ?? 0} suffix="%" />, note: `${o.right} right, ${o.answers - o.right} wrong` },
              { label: "Challenges finished", value: <Odometer value={s.totals.finished} />, note: o.completion === null ? "None closed yet" : `${o.completion}% of those you started` },
              { label: "Time in challenges", value: <span className="text-[22px]">{minutes(s.totals.ms)}</span>, note: "Only while a question was open" },
              { label: "Questions mastered", value: <Odometer value={o.known} />, note: `of ${BANK.length}, right at least once` },
              { label: "Day streak", value: <Odometer value={days} />, note: "Days in a row with a finished challenge" },
            ].map((x) => (
              <div key={x.label}>
                <dt className="text-[13px] text-slate-300">{x.label}</dt>
                <dd>
                  <div className="mt-1 flex h-9 items-end font-display text-[30px] leading-none text-medical">{x.value}</div>
                  <p className="mt-1.5 text-[12.5px] leading-snug text-slate-500">{x.note}</p>
                </dd>
              </div>
            ))}
          </dl>

          <section aria-label="Strengths" className="flex flex-col gap-2 text-[13.5px] leading-relaxed text-slate-300">
            {o.strongest.length + o.weakest.length === 0 && <p>Answer {ENOUGH} questions about one system to see whether it is a strength.</p>}
            {o.strongest.length > 0 && (
              <p>
                <span className="text-slate-100">Strongest systems:</span> {names(o.strongest)}
              </p>
            )}
            {o.weakest.length > 0 && (
              <p>
                <span className="text-slate-100">Need more practice:</span> {names(o.weakest)}
              </p>
            )}
            {again.length > 0 && (
              <div className="mt-1">
                <Button onClick={() => onStart({ mode: "review", difficulty: null, ids: again.slice(0, 10) })}>{again.length === 1 ? "Revise the question you missed" : `Revise ${Math.min(10, again.length)} of ${again.length} missed questions`}</Button>
              </div>
            )}
          </section>

          {recent.length > 0 && (
            <section aria-labelledby="hx-recent-badges">
              <h2 id="hx-recent-badges" className="font-display text-[18px] text-medical">
                Latest achievements
              </h2>
              <ul className="mt-2 flex flex-col gap-1.5">
                {recent.map(([id]) => (
                  <li key={id} className="flex items-center gap-2 text-[13.5px] text-slate-200">
                    <CheckDraw size={14} /> {BADGE[id].title}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {s.attempts.length > 0 && (
            <section aria-labelledby="hx-history">
              <h2 id="hx-history" className="font-display text-[18px] text-medical">
                Recent challenges
              </h2>
              <ul className="mt-1 divide-y divide-line">
                {[...s.attempts].reverse().slice(0, 12).map((a) => (
                  <li key={a.id}>
                    <button type="button" onClick={() => onOpenAttempt(a.id)} className="flex min-h-14 w-full items-center justify-between gap-4 py-2 text-left transition-colors hover:text-slate-50">
                      <span>
                        <span className="block text-[13.5px] text-slate-100">{runTitle(a)}</span>
                        <span className="text-[12.5px] text-slate-400">
                          {new Date(a.at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                          {a.mode === "quick" || a.mode === "explorer" || a.mode === "timed" ? `, ${levelLabel(a.difficulty).toLowerCase()}` : ""}
                        </span>
                      </span>
                      <span className="text-right text-[13.5px] tabular-nums text-slate-200">
                        {a.right} of {a.total}
                        <span className="block text-[12.5px] text-slate-400">{a.xp} XP</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <div>
        <Expandable title="Body systems" defaultOpen={o.answers > 0}>
          <Coverage rows={bySystem(s)} label="System" />
        </Expandable>
        <Expandable title="Question categories" defaultOpen={false}>
          <Coverage rows={byCategory(s)} label="Category" />
        </Expandable>
        <Expandable title="How Arena XP works" defaultOpen={false}>
          <ul className="flex list-disc flex-col gap-1.5 pl-4 text-[13.5px] leading-relaxed text-slate-300 marker:text-slate-600">
            {XP_RULES.map((r) => (
              <li key={r}>{r}</li>
            ))}
            <li>Level 2 takes 100 XP, and each level after it takes 100 more than the one before.</li>
            <li>Arena XP is the Arena&apos;s own game score. My learning keeps a separate learning XP for every world, with simpler rules and no bonuses, so the two totals differ.</li>
          </ul>
        </Expandable>
      </div>

      <footer className="border-t border-line pt-4">
        <p className="measure text-[12.5px] leading-relaxed text-slate-400">
          {s.unsaved ? "Your browser is blocking storage, so this record lasts only until you close the page. " : "You are playing as a guest. This record is kept only in this browser: clearing site data removes it, and it doesn’t follow you to another device. "}
          The Arena has no leaderboard.
        </p>
        <div className="mt-2">
          <Button
            size="sm"
            variant="ghost"
            disabled={!s.totals.started}
            onClick={async () => {
              if (await confirmAction({ title: "Clear your arena record?", body: "XP, achievements, history and any unfinished challenge are removed. Notes and study topics stay.", confirm: "Clear arena record" })) toast("Arena record cleared", { action: { label: "Undo", run: s.reset() } });
            }}
          >
            Clear arena record
          </Button>
        </div>
      </footer>
    </div>
  );
}
