import assert from "node:assert/strict";
import { test } from "node:test";
import { ORGANS } from "@/data/organs";
import { readCourse } from "@/features/courses/model";
import { EMPTY_LIBRARY, mergeLibraries, readLibrary } from "@/features/research/library";
import { RESEARCH_TOPICS, topicForDisease, topicForOrgan, topicsOfPaper } from "@/lib/research/anatomy";
import { quoteFound, verify, type AssistOutput } from "@/lib/research/assist";
import { comparability, designsOf, noticeSummary } from "@/lib/research/evidence";
import { readAiExercises, sourceExercises } from "@/lib/research/exercises";
import { readAbstract, fullTextAllowed } from "@/lib/research/europepmc";
import { isPaperId, parsePaperId } from "@/lib/research/ids";
import { safeReturn } from "@/lib/navigation";
import { mergeLists, mergePaper } from "@/lib/research/merge";
import { readPubMedArticle } from "@/lib/research/pubmed";
import { europePmcQuery, pubmedQuery, readSearch } from "@/lib/research/query";
import { abstractAspect, indexedPopulation, statedLimitations } from "@/lib/research/sections";
import type { Paper } from "@/lib/research/types";
import { readJats } from "@/lib/research/xml";
import { grade } from "@/features/challenge-arena/engine";

const paper = (over: Partial<Paper> = {}): Paper => ({
  id: "pmid-123",
  kind: "article",
  pmid: "123",
  pmcid: null,
  doi: null,
  title: "A study",
  authors: ["Smith J"],
  authorsTotal: 1,
  journal: "J Test",
  book: null,
  date: "2024-03-01",
  abstract: null,
  pubTypes: ["Journal Article"],
  mesh: [],
  keywords: [],
  openAccess: false,
  license: null,
  sourceUrl: "https://pubmed.ncbi.nlm.nih.gov/123/",
  providers: ["Europe PMC"],
  citedBy: null,
  notices: [],
  coi: null,
  hasReferences: false,
  ...over,
});

test("paper ids: only well-formed ids of known kinds", () => {
  assert.deepEqual(parsePaperId("pmid-32188912"), { kind: "pmid", value: "32188912" });
  assert.deepEqual(parsePaperId("nbk-NBK430685"), { kind: "nbk", value: "NBK430685" });
  for (const bad of ["pmid-0", "pmid-12a", "ppr-123", "doi-10.1/x", "../etc", "pmid-1234567890", 42]) assert.equal(isPaperId(bad), false, String(bad));
});

test("searches: browser input never becomes provider syntax", () => {
  const p = (q: Record<string, string>) => readSearch(new URLSearchParams(q));
  assert.ok("error" in p({ q: 'heart" OR SRC:PAT' }), "quotes and colons refused");
  assert.ok("error" in p({}), "empty refused");
  assert.ok("error" in p({ topic: "structure:unicorn" }), "unknown topic refused");
  assert.ok("error" in p({ q: "Smith J2", field: "author" }), "digits in author names refused");
  const s = p({ q: "cardiac AND muscle", topic: "structure:heart", type: "rct", oa: "1" });
  assert.ok(!("error" in s));
  if ("error" in s) return;
  assert.equal(europePmcQuery(s), 'MESH:"Heart" AND (cardiac and muscle) AND PUB_TYPE:"Randomized Controlled Trial" AND OPEN_ACCESS:y AND SRC:MED');
  assert.equal(pubmedQuery(s), '"Heart"[majr] AND (cardiac and muscle) AND randomized controlled trial[pt] AND free full text[sb]');
  const t = p({ q: "Braunwald E", field: "author" });
  assert.ok(!("error" in t) && europePmcQuery(t).startsWith('AUTH:"Braunwald E"') && europePmcQuery(t).endsWith("(SRC:MED OR SRC:PMC OR SRC:PPR)"));
});

test("anatomy: every research link points at a real structure or condition", () => {
  for (const t of RESEARCH_TOPICS) {
    if (t.organ) assert.ok(ORGANS[t.organ], `${t.id} → ${t.organ}`);
    assert.match(t.mesh, /^[A-Z][\w ,'-]+$/, t.id);
  }
  assert.equal(topicForOrgan("heart")?.mesh, "Heart");
  assert.equal(topicForOrgan("lung_right")?.mesh, "Lung");
  assert.equal(topicForDisease("asthma")?.mesh, "Asthma");
  assert.equal(topicForOrgan("biceps_brachii"), null, "no MeSH major topic, so no link");
  const linked = topicsOfPaper([{ name: "Humans", major: false }, { name: "Myocardial Contraction", major: false }, { name: "Heart", major: true }]);
  assert.deepEqual(linked.map((l) => l.topic.id), ["structure:heart", "process:myocardial-contraction"]);
});

test("evidence: designs come only from indexing, retractions override, no scores", () => {
  assert.deepEqual(designsOf(paper({ pubTypes: ["Systematic Review", "Meta-Analysis", "Journal Article"] })), ["systematic-review", "meta-analysis"]);
  assert.deepEqual(designsOf(paper({ pubTypes: ["review-article", "Review"] })), ["review"]);
  assert.deepEqual(designsOf(paper({ pubTypes: ["Journal Article"], mesh: [{ name: "Animals", major: false }, { name: "Mice", major: false }] })), ["animal"]);
  assert.deepEqual(designsOf(paper({ pubTypes: ["Journal Article"] })), []);
  assert.deepEqual(designsOf(paper({ kind: "preprint", pubTypes: ["Preprint"] })), ["preprint"]);
  assert.equal(noticeSummary(paper({ pubTypes: ["Retracted Publication"] })).level, "retracted");
  assert.equal(noticeSummary(paper({ notices: [{ type: "correction", reference: null, url: null }] })).level, "corrected");
  const notes = comparability([paper({ pubTypes: ["Randomized Controlled Trial"] }), paper({ pubTypes: ["Case Reports"] })]);
  assert.ok(notes[0].includes("not directly comparable"));
  assert.deepEqual(comparability([paper({ pubTypes: ["Review"] }), paper({ pubTypes: ["Review"] })]), []);
});

test("Europe PMC abstracts keep their own headings", () => {
  assert.deepEqual(readAbstract("<h4>Background</h4>Why.<h4>Methods:</h4>How <i>exactly</i>."), [
    { label: "Background", text: "Why." },
    { label: "Methods", text: "How exactly." },
  ]);
  assert.equal(readAbstract("   "), null);
});

test("full text only for open access under an open licence", () => {
  assert.equal(fullTextAllowed(paper({ pmcid: "PMC1", openAccess: true, license: "cc by" })).ok, true);
  assert.equal(fullTextAllowed(paper({ pmcid: "PMC1", openAccess: true, license: null })).ok, false);
  assert.equal(fullTextAllowed(paper({ pmcid: "PMC1", openAccess: false, license: "cc by" })).ok, false);
  assert.equal(fullTextAllowed(paper({ pmcid: null })).ok, false);
});

test("PubMed records: structured abstract, retraction, COI, MeSH main topics", () => {
  const xml = `<PubmedArticleSet><PubmedArticle><MedlineCitation><PMID Version="1">9500320</PMID><Article><Journal><Title>Lancet (London, England)</Title><JournalIssue><PubDate><Year>1998</Year><Month>Feb</Month><Day>28</Day></PubDate></JournalIssue></Journal>
<ArticleTitle>A <i>retracted</i> paper &amp; more.</ArticleTitle><Abstract><AbstractText Label="BACKGROUND">Why it was done.</AbstractText><AbstractText Label="METHODS">What was done.</AbstractText></Abstract>
<AuthorList><Author><LastName>Doe</LastName><Initials>J</Initials></Author><Author><CollectiveName>The Group</CollectiveName></Author></AuthorList>
<PublicationTypeList><PublicationType UI="D016428">Journal Article</PublicationType><PublicationType UI="D016441">Retracted Publication</PublicationType></PublicationTypeList></Article>
<MeshHeadingList><MeshHeading><DescriptorName MajorTopicYN="N">Humans</DescriptorName></MeshHeading><MeshHeading><DescriptorName MajorTopicYN="N">Colon</DescriptorName><QualifierName MajorTopicYN="Y">pathology</QualifierName></MeshHeading></MeshHeadingList>
<CoiStatement>None declared.</CoiStatement><CommentsCorrectionsList><CommentsCorrections RefType="RetractionIn"><RefSource>Lancet. 2010</RefSource><PMID Version="1">20137807</PMID></CommentsCorrections><CommentsCorrections RefType="CommentIn"><RefSource>x</RefSource></CommentsCorrections></CommentsCorrectionsList></MedlineCitation>
<PubmedData><ArticleIdList><ArticleId IdType="pubmed">9500320</ArticleId><ArticleId IdType="doi">10.1016/S0140-6736(97)11096-0</ArticleId></ArticleIdList></PubmedData></PubmedArticle></PubmedArticleSet>`;
  const p = readPubMedArticle(xml)!;
  assert.equal(p.title, "A retracted paper & more");
  assert.equal(p.date, "1998-02-28");
  assert.deepEqual(p.authors, ["Doe J", "The Group"]);
  assert.deepEqual(p.abstract, [{ label: "BACKGROUND", text: "Why it was done." }, { label: "METHODS", text: "What was done." }]);
  assert.deepEqual(p.notices, [{ type: "retraction", reference: "Lancet. 2010", url: "https://pubmed.ncbi.nlm.nih.gov/20137807/" }]);
  assert.equal(p.coi, "None declared.");
  assert.equal(p.doi, "10.1016/S0140-6736(97)11096-0");
  assert.deepEqual(p.mesh, [{ name: "Humans", major: false }, { name: "Colon", major: true }]);
  assert.equal(noticeSummary(p).level, "retracted");
});

test("open full text: sections and roles from the article, back matter, figures and markup left out", () => {
  const xml = `<article><front><license><license-p>CC BY 4.0</license-p></license></front><body>
<sec sec-type="intro"><title>Introduction</title><p>Hearts <italic>beat</italic>.</p></sec>
<sec><title>Results</title><sec><title>Sub one</title><p>Found A.</p><fig><caption><p>Figure text</p></caption></fig></sec></sec>
<sec><title>Study limitations</title><p>Small sample.</p></sec>
<sec><title>Footnotes</title><p>Publisher note.</p></sec></body></article>`;
  const ft = readJats(xml, "test")!;
  assert.deepEqual(ft.sections.map((s) => [s.title, s.role]), [["Introduction", "introduction"], ["Results", "results"], ["Study limitations", "limitations"]]);
  assert.deepEqual(ft.sections[1].paragraphs, [{ heading: "Sub one", text: "Found A." }]);
  assert.equal(ft.sections[0].paragraphs[0].text, "Hearts beat.");
  assert.equal(ft.licenseText, "CC BY 4.0");
  assert.equal(statedLimitations(ft)?.text, "Small sample.");
});

test("merging: the same paper from two providers becomes one record, nothing invented", () => {
  const a = paper({ abstract: [{ label: null, text: "plain" }], providers: ["Europe PMC"], pmcid: "PMC9" });
  const b = paper({ abstract: [{ label: "METHODS", text: "m" }], providers: ["PubMed"], coi: "COI", mesh: [{ name: "Heart", major: true }], notices: [{ type: "retraction", reference: "r", url: null }] });
  const m = mergePaper(a, b);
  assert.deepEqual(m.providers, ["Europe PMC", "PubMed"]);
  assert.equal(m.abstract?.[0].label, "METHODS", "structured abstract preferred");
  assert.equal(m.coi, "COI");
  assert.equal(m.pmcid, "PMC9");
  const list = mergeLists([a, paper({ id: "pmid-2", pmid: "2" })], [b, paper({ id: "pmid-3", pmid: "3" })]);
  assert.deepEqual(list.map((p) => p.id), ["pmid-123", "pmid-2", "pmid-3"], "interleaved by rank, duplicates folded in");
});

test("labelled parts and indexed population, or null", () => {
  const parts = [{ label: "OBJECTIVE", text: "Q" }, { label: "DESIGN", text: "M1" }, { label: "PARTICIPANTS", text: "M2" }, { label: "RESULTS", text: "R" }];
  assert.equal(abstractAspect(parts, "question"), "Q");
  assert.equal(abstractAspect(parts, "methods"), "M1 M2");
  assert.equal(abstractAspect(parts, "conclusions"), null);
  assert.equal(abstractAspect([{ label: null, text: "x" }], "findings"), null);
  assert.deepEqual(indexedPopulation(paper({ mesh: [{ name: "Humans", major: false }, { name: "Aged", major: false }, { name: "Heart", major: true }] })), ["Humans", "Aged"]);
  assert.equal(indexedPopulation(paper()), null);
});

test("assistant: reported points need a quote found in that source; others are flagged", () => {
  const sources = [{ id: "pmid-1", title: "One", url: "https://pubmed.ncbi.nlm.nih.gov/1/", text: "RESULTS: Mortality fell by 12% in the treated group over two years." }];
  assert.equal(quoteFound("mortality fell by 12 %  in the treated group", sources[0].text), true, "punctuation and case ignored");
  assert.equal(quoteFound("mortality fell", sources[0].text), false, "too short to count");
  const out: AssistOutput = {
    title: "T",
    reported: [
      { text: "Mortality fell", source: 1, quote: "Mortality fell by 12% in the treated group" },
      { text: "Invented", source: 1, quote: "Mortality fell by 50% in everyone" },
      { text: "Wrong source", source: 3, quote: "Mortality fell by 12% in the treated group" },
    ],
    simplified: ["s"],
    interpretation: ["i"],
    agreements: [{ text: "a", sources: [1, 9] }],
    disagreements: [],
    questions: [],
    notReported: ["Sample size"],
    anatomy: ["heart", "unicorn"],
  };
  const v = verify(out, sources);
  assert.deepEqual(v.reported.map((r) => r.text), ["Mortality fell"]);
  assert.deepEqual(v.unverified.map((r) => r.text), ["Invented", "Wrong source"]);
  assert.deepEqual(v.agreements, [{ text: "a", sources: [1] }]);
  assert.deepEqual(v.anatomy, ["heart"]);
  assert.equal(v.sources[0].id, "pmid-1");
});

test("exercises: answers from the record, graded by the Arena engine; unsupported AI questions dropped", () => {
  const p = paper({
    pubTypes: ["Randomized Controlled Trial", "Journal Article"],
    mesh: [{ name: "Heart", major: true }],
    abstract: [
      { label: "BACKGROUND", text: "Heart failure is common and costly in older adults worldwide." },
      { label: "METHODS", text: "We randomly assigned 400 adults to exercise training or usual care for one year." },
      { label: "RESULTS", text: "Exercise training improved walking distance compared with usual care at twelve months." },
      { label: "CONCLUSIONS", text: "Exercise training may improve function in heart failure." },
    ],
  });
  const ex = sourceExercises(p);
  const design = ex.find((e) => e.kind === "methodology")!;
  assert.equal(design.type === "choice" && design.options[0], "Randomised controlled trial");
  assert.equal(grade(design, "Randomised controlled trial"), true);
  assert.equal(grade(design, "Case report"), false);
  const sections = ex.filter((e) => e.kind === "comprehension");
  assert.equal(sections.length, 2);
  assert.ok(sections.every((s) => s.type === "choice" && s.q.includes(s.quote!)));
  assert.equal(ex[0].topic, "organ:heart", "filed under the indexed structure");
  assert.ok(sourceExercises(paper({ pubTypes: ["Retracted Publication"] })).some((e) => e.type === "truefalse" && e.answer === false));
  assert.deepEqual(sourceExercises(paper({ pubTypes: ["Journal Article"] })), [], "nothing to ask without labels or a design");

  const abstractText = p.abstract!.map((a) => `${a.label}: ${a.text}`).join("\n");
  const { kept, dropped } = readAiExercises(
    p,
    [
      { kind: "comprehension", q: "How long was the trial?", correct: "One year", distractors: ["Six weeks", "Five years", "One year"], explain: "e", quote: "to exercise training or usual care for one year" },
      { kind: "critical", q: "Made up", correct: "x", distractors: ["y", "z"], explain: "e", quote: "the drug cured everyone in the study cohort" },
      { kind: "clinical-advice", q: "?", correct: "x", distractors: ["y", "z"], explain: "", quote: "Exercise training may improve function" },
    ],
    abstractText,
  );
  assert.equal(kept.length, 1);
  assert.equal(dropped, 2);
  assert.deepEqual(kept[0].type === "choice" && kept[0].options, ["One year", "Six weeks", "Five years"]);
});

test("library: checked on the way in, removals survive merging, latest edit wins", () => {
  const now = Date.now();
  const lib = readLibrary({
    papers: {
      a: { id: "pmid-1", title: "One", savedAt: now, updatedAt: now, note: "x".repeat(5000), authors: ["A"], sourceUrl: "javascript:alert(1)" },
      b: { id: "../../etc", title: "Bad", savedAt: now },
    },
    collections: [{ id: "c1-abcd", name: "  Heart  ", paperIds: ["pmid-1", "bad"], updatedAt: now }],
    topics: [{ id: "structure:heart", at: now }, { id: "structure:unicorn", at: now }],
  });
  assert.deepEqual(Object.keys(lib.papers), ["pmid-1"]);
  assert.equal(lib.papers["pmid-1"].note.length, 4000);
  assert.equal(lib.papers["pmid-1"].sourceUrl, "");
  assert.deepEqual(lib.collections[0].paperIds, ["pmid-1"]);
  assert.equal(lib.collections[0].name, "Heart");
  assert.equal(lib.topics.length, 1);

  const here = { ...EMPTY_LIBRARY, papers: {}, removed: { "paper:pmid-1": now + 10 } };
  const merged = mergeLibraries(here, lib);
  assert.deepEqual(merged.papers, {}, "removed on this device stays removed");
  const newer = { ...lib, papers: { "pmid-1": { ...lib.papers["pmid-1"], note: "newer", updatedAt: now + 50 } } };
  assert.equal(mergeLibraries(lib, newer).papers["pmid-1"].note, "newer");
});

test("back links only return to HUMANX pages", () => {
  assert.equal(safeReturn("/research?topic=structure%3Aheart&type=review"), "/research?topic=structure%3Aheart&type=review");
  assert.equal(safeReturn("/research/paper/pmid-1"), "/research/paper/pmid-1");
  assert.equal(safeReturn("/explorer?focus=heart"), "/explorer?focus=heart");
  for (const bad of ["https://evil.example/research", "//evil.example", "/researcher", "/explorer/x", "/studio", "/research?x=<script>", "/\\evil", null]) assert.equal(safeReturn(bad), null, String(bad));
});

test("courses: reading lists keep only real paper ids and links to the research sources", () => {
  const c = readCourse({
    title: "T",
    summary: "S",
    modules: [
      {
        id: "mod-1111",
        title: "M",
        lessons: [
          {
            id: "les-aaaa",
            title: "L",
            blocks: [
              {
                id: "blk-0001",
                type: "research",
                title: "Read",
                task: "Compare designs",
                papers: [
                  { id: "pmid-1", title: "Real", authors: "A", year: "2020", url: "https://pubmed.ncbi.nlm.nih.gov/1/", note: "why" },
                  { id: "pmid-1", title: "Duplicate", url: "https://pubmed.ncbi.nlm.nih.gov/1/" },
                  { id: "pmid-2", title: "Elsewhere", url: "https://evil.example/2" },
                  { id: "fake", title: "Fake", url: "https://pubmed.ncbi.nlm.nih.gov/3/" },
                  { id: "nbk-NBK430685", title: "Chapter", url: "https://www.ncbi.nlm.nih.gov/books/NBK430685/", year: "20xx" },
                ],
              },
            ],
          },
        ],
      },
    ],
  });
  const b = c.modules[0].lessons[0].blocks[0];
  assert.equal(b.type, "research");
  if (b.type !== "research") return;
  assert.deepEqual(b.papers.map((p) => p.id), ["pmid-1", "nbk-NBK430685"]);
  assert.equal(b.papers[1].year, null);
});
