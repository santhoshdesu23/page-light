import type { ReadingTaskType, SupportedLanguage } from "@/types/reading";

export interface PageVisit {
  pageNumber: number;
  firstVisitedAt: string;
  lastVisitedAt: string;
  visitCount: number;
  markedAsRead?: boolean;
}

export interface SectionInfo {
  id: string;
  title: string;
  startPage: number;
  endPage: number;
  detectedHeading: boolean;
}

export type SummaryLength = "quick" | "detailed";

export interface SectionSummary {
  id: string;
  sectionIdentifier: string;
  startPage: number;
  endPage: number;
  summary: string;
  keyPoints: string[];
  length: SummaryLength;
  sourcePages: number[];
  language: SupportedLanguage;
  generatedAt: string;
  contentHash: string;
}

export interface CachedRecap {
  id: string;
  upToPage: number;
  visitedPages: number[];
  recap: string;
  sourcePages: number[];
  language: SupportedLanguage;
  generatedAt: string;
  contentHash: string;
}

export interface ConceptNote {
  id: string;
  name: string;
  kind: "concept" | "character";
  description: string;
  sourcePages: number[];
  updatedAt: string;
}

export interface BookConversation {
  id: string;
  bookId: string;
  question: string;
  answer: string;
  sourcePages: number[];
  taskType: ReadingTaskType;
  language: SupportedLanguage;
  createdAt: string;
}

export interface BookMemory {
  bookId: string;
  schemaVersion: 1;
  createdAt: string;
  updatedAt: string;
  pageVisits: Record<number, PageVisit>;
  sectionSummaries: SectionSummary[];
  cachedRecaps: CachedRecap[];
  conceptNotes: ConceptNote[];
  conversations: BookConversation[];
}
