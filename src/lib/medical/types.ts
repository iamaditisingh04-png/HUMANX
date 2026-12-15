import type { ParsedSummary } from "./summarySections";

/** Shapes returned by HUMANX's /api/medical/* routes (shared by server and client). */

export interface HealthTopic {
  title: string;
  url: string;
  summary: string;
  altTitles: string[];
  organization: string | null;
}

/** One MedlinePlus health topic, split into sections (text unchanged from the source). */
export interface ConditionDetail extends ParsedSummary {
  title: string;
  url: string;
  altTitles: string[];
  organization: string | null;
}

export interface ResearchArticle {
  pmid: string;
  title: string;
  journal: string;
  year: string;
  authors: string;
  url: string;
  isReview: boolean;
}

export interface MedicalApiResult<T> {
  source: { name: string; url: string; attribution: string };
  query: string;
  total: number;
  items: T[];
  /** ISO time the upstream data was fetched (cached responses keep their original time). */
  fetchedAt: string;
}

export interface MedicalApiError {
  error: string;
}
