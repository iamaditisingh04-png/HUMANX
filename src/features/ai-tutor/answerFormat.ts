import { mergeActions, parseActionLine } from "./actions";
import type { SourceLink, TutorAnswer } from "./types";

/**
 * The live tutor writes plain text in a small fixed format, so an answer can be shown while it is
 * still arriving. This reads that text (complete or not) into the same shape the demo mode uses.
 *
 *   # Title
 *   ## Heading
 *   - A point, with a citation [S1]
 *   ## Established        → only points that cite a supplied reference stay here
 *   ## Simplified or uncertain
 *   SAFETY: …             → shown as a safety note
 *   ACTIONS: focusOrgan=heart; …   → validated against the fixed action list, never shown as text
 */
const CITE = /\[S(\d{1,2})\]/g;

/** Citations that point at a reference the server really supplied. */
export const citesIn = (text: string, count: number) => [...text.matchAll(CITE)].map((m) => Number(m[1])).filter((n) => n >= 1 && n <= count);
export const withoutCites = (text: string) => text.replace(/\s*\[S\d{1,2}\]/g, "");

const tidy = (s: string) => s.replace(/\*\*|__|`/g, "").trim();

export function parseAnswer(text: string, references: readonly SourceLink[]): TutorAnswer {
  const answer: TutorAnswer = { title: "", sections: [], established: [], uncertain: [], sources: [] };
  let actions: ReturnType<typeof parseActionLine> = [];
  const add = (point: string) => {
    if (!answer.sections.length) answer.sections.push({ heading: "", points: [] });
    answer.sections[answer.sections.length - 1].points.push(point);
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    // A half-arrived "ACTIO" must not flash up as text.
    if (/^(A(C(T(I(O(N(S:?)?)?)?)?)?)?|S(A(F(E(T(Y:?)?)?)?)?)?|#+)$/.test(line)) continue;
    if (line.startsWith("ACTIONS:")) actions = parseActionLine(line.slice(8));
    else if (line.startsWith("SAFETY:")) answer.safetyNote = tidy(line.slice(7)) || undefined;
    else if (/^# /.test(line) && !answer.title) answer.title = tidy(line.slice(2));
    else if (/^#{1,4} /.test(line)) answer.sections.push({ heading: tidy(line.replace(/^#+ /, "")), points: [] });
    else add(tidy(line.replace(/^([-•*]|\d+[.)]) /, "")));
  }

  // Sources are listed in the order they are first cited, and the marks are renumbered to match.
  const used = [...new Set(citesIn(text, references.length))];
  // Numbers for references that were never supplied are removed, not shown.
  const keep = (p: string) =>
    p
      .replace(CITE, (_, n: string) => (used.includes(Number(n)) ? `[S${used.indexOf(Number(n)) + 1}]` : ""))
      .replace(/ +([.,;])/g, "$1")
      .trim();
  const sections: TutorAnswer["sections"] = [];
  for (const s of answer.sections) {
    const points = s.points.map(keep).filter(Boolean);
    if (/^established/i.test(s.heading)) {
      answer.established.push(...points.filter((p) => citesIn(p, references.length).length));
      const unsupported = points.filter((p) => !citesIn(p, references.length).length);
      if (unsupported.length) sections.push({ heading: "Also worth knowing", points: unsupported });
    } else if (/^(simplified|uncertain)/i.test(s.heading)) answer.uncertain.push(...points);
    else sections.push({ heading: s.heading, points });
  }
  answer.sections = sections.filter((s) => s.points.length || s.heading);
  answer.sources = used.map((n) => references[n - 1]);
  if (actions.length) answer.actions = mergeActions(actions);
  return answer;
}

/** Plain text for copying, notes and speech. */
export function answerText(a: TutorAnswer, { sources = true }: { sources?: boolean } = {}): string {
  const lines = [a.title, ""];
  if (a.safetyNote) lines.push(a.safetyNote, "");
  for (const s of a.sections) lines.push(...(s.heading ? [s.heading] : []), ...s.points.map((p) => `- ${withoutCites(p)}`), "");
  if (a.established.length) lines.push("Established", ...a.established.map((p) => `- ${withoutCites(p)}`), "");
  if (sources && a.sources.length) lines.push("Sources", ...a.sources.map((s) => `- ${s.label}: ${s.url}`));
  return lines.join("\n").trim();
}
