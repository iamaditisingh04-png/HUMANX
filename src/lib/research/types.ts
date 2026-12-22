/**
 * The Research Lab's source and citation model, shared by the server and the browser.
 *
 * Every field is copied from a provider's record (Europe PMC, PubMed, NCBI Bookshelf) or left null.
 * Nothing here is written by HUMANX or by AI: missing metadata stays missing.
 */

export type Provider = "Europe PMC" | "PubMed" | "NCBI Bookshelf";

export const PROVIDERS: Record<Provider, { url: string; attribution: string }> = {
  "Europe PMC": { url: "https://europepmc.org/", attribution: "Europe PMC (EMBL-EBI) REST API" },
  PubMed: { url: "https://pubmed.ncbi.nlm.nih.gov/", attribution: "PubMed via NCBI E-utilities, U.S. National Library of Medicine" },
  "NCBI Bookshelf": { url: "https://www.ncbi.nlm.nih.gov/books/", attribution: "NCBI Bookshelf via NCBI E-utilities, U.S. National Library of Medicine" },
};

/** One part of an abstract. `label` is the source's own heading (BACKGROUND, METHODS…), or null. */
export interface AbstractPart {
  label: string | null;
  text: string;
}

/** A retraction, correction or expression of concern, as the source lists it. */
export interface Notice {
  type: "retraction" | "retracted" | "concern" | "correction";
  /** The source's citation for the notice, when it gives one. */
  reference: string | null;
  url: string | null;
}

export interface Paper {
  /** HUMANX id: `pmid-123`, `ppr-PPR123`, `pmc-PMC123` or `nbk-NBK123`. */
  id: string;
  kind: "article" | "preprint" | "book";
  pmid: string | null;
  pmcid: string | null;
  doi: string | null;
  title: string;
  /** As listed by the source; `authorsTotal` may be larger when a list was shortened. */
  authors: string[];
  authorsTotal: number;
  journal: string | null;
  /** Book title, for NCBI Bookshelf chapters. */
  book: string | null;
  /** `YYYY-MM-DD`, `YYYY-MM` or `YYYY`, whatever precision the source gives. */
  date: string | null;
  abstract: AbstractPart[] | null;
  pubTypes: string[];
  /** MeSH headings assigned by the National Library of Medicine; `major` marks main topics. */
  mesh: { name: string; major: boolean }[];
  keywords: string[];
  openAccess: boolean;
  /** Licence as the source states it (e.g. "cc by"); null when not given. */
  license: string | null;
  sourceUrl: string;
  /** Which providers this record's fields came from. */
  providers: Provider[];
  citedBy: number | null;
  notices: Notice[];
  /** Conflict-of-interest statement, when the record carries one. */
  coi: string | null;
  hasReferences: boolean;
}

/** One section of an open-access full text, with its paragraphs as plain text. */
export interface Section {
  title: string;
  /** Normalised role, for comparison and navigation; "other" for anything else. */
  role: "introduction" | "methods" | "results" | "discussion" | "conclusions" | "limitations" | "other";
  paragraphs: { heading: string | null; text: string }[];
}

export interface FullText {
  sections: Section[];
  /** The licence statement from the article itself. */
  licenseText: string | null;
  source: string;
}

export interface Reference {
  title: string | null;
  authors: string | null;
  journal: string | null;
  year: string | null;
  /** HUMANX id when the reference is itself indexed, so it can be opened here. */
  id: string | null;
  doi: string | null;
}

export interface ProviderStatus {
  provider: Provider;
  ok: boolean;
  total: number | null;
  error?: string;
  /** How this source took part, when it was not an ordinary search (e.g. only adding details). */
  note?: string;
}

export interface SearchResponse {
  papers: Paper[];
  providers: ProviderStatus[];
  /** Pass back to get the next page; null at the end. */
  next: string | null;
}

export interface PaperResponse {
  paper: Paper;
  fullText: FullText | null;
  /** Why the full text is not shown, when it is not. */
  fullTextNote: string;
  providers: ProviderStatus[];
}
