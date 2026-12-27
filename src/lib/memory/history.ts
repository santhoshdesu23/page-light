import type { BookMemory, PageVisit } from "./types";

export function createEmptyMemory(
  bookId: string,
  now = new Date().toISOString()
): BookMemory {
  return {
    bookId,
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    pageVisits: {},
    sectionSummaries: [],
    cachedRecaps: [],
    conceptNotes: [],
    conversations: [],
  };
}

export function normalizeBookMemory(
  raw: Partial<BookMemory> | null | undefined,
  bookId: string
): BookMemory {
  const now = new Date().toISOString();
  if (!raw || typeof raw !== "object") {
    return createEmptyMemory(bookId, now);
  }

  return {
    bookId: raw.bookId || bookId,
    schemaVersion: 1,
    createdAt: raw.createdAt || now,
    updatedAt: raw.updatedAt || now,
    pageVisits: raw.pageVisits && typeof raw.pageVisits === "object" ? raw.pageVisits : {},
    sectionSummaries: Array.isArray(raw.sectionSummaries) ? raw.sectionSummaries : [],
    cachedRecaps: Array.isArray(raw.cachedRecaps) ? raw.cachedRecaps : [],
    conceptNotes: Array.isArray(raw.conceptNotes) ? raw.conceptNotes : [],
    conversations: Array.isArray(raw.conversations) ? raw.conversations : [],
  };
}

export function recordPageVisit(
  memory: BookMemory,
  pageNumber: number,
  now = new Date().toISOString()
): BookMemory {
  if (!Number.isFinite(pageNumber) || pageNumber < 1) {
    return memory;
  }
  const normalizedPage = Math.trunc(pageNumber);
  const existing: PageVisit | undefined = memory.pageVisits[normalizedPage];

  const nextVisit: PageVisit = existing
    ? {
        ...existing,
        lastVisitedAt: now,
        visitCount: existing.visitCount + 1,
      }
    : {
        pageNumber: normalizedPage,
        firstVisitedAt: now,
        lastVisitedAt: now,
        visitCount: 1,
      };

  return {
    ...memory,
    updatedAt: now,
    pageVisits: {
      ...memory.pageVisits,
      [normalizedPage]: nextVisit,
    },
  };
}

export function togglePageMarkedAsRead(
  memory: BookMemory,
  pageNumber: number,
  now = new Date().toISOString()
): BookMemory {
  const normalizedPage = Math.trunc(pageNumber);
  const existing = memory.pageVisits[normalizedPage];
  const nextMarked = !(existing?.markedAsRead ?? false);

  const nextVisit: PageVisit = existing
    ? {
        ...existing,
        lastVisitedAt: now,
        markedAsRead: nextMarked,
      }
    : {
        pageNumber: normalizedPage,
        firstVisitedAt: now,
        lastVisitedAt: now,
        visitCount: 1,
        markedAsRead: nextMarked,
      };

  return {
    ...memory,
    updatedAt: now,
    pageVisits: {
      ...memory.pageVisits,
      [normalizedPage]: nextVisit,
    },
  };
}

/**
 * Spoiler-safe page filter: returns sorted page numbers that the user has
 * actually visited AND that are at or before the current reading position.
 */
export function getEligibleVisitedPages(
  memory: BookMemory,
  currentPage: number
): number[] {
  const maxAllowed = Math.max(1, Math.trunc(currentPage));
  return Object.values(memory.pageVisits)
    .map((v) => v.pageNumber)
    .filter((pageNum) => pageNum >= 1 && pageNum <= maxAllowed)
    .sort((a, b) => a - b);
}

export function hashContent(text: string): string {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}
