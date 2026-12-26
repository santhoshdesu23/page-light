import type { BookDocument, ReadingProgress } from "./types";

export function clampPageNumber(page: number, totalPages: number): number {
  if (totalPages <= 0) return 1;
  if (!Number.isFinite(page)) return 1;
  return Math.min(Math.max(Math.trunc(page), 1), totalPages);
}

export function calculateProgressPercentage(
  currentPage: number,
  totalPages: number
): number {
  if (totalPages <= 0) return 0;
  const clamped = clampPageNumber(currentPage, totalPages);
  const raw = Math.round((clamped / totalPages) * 100);
  return Math.min(Math.max(raw, 0), 100);
}

export function createInitialProgress(
  totalPages: number,
  now = new Date().toISOString()
): ReadingProgress {
  return {
    currentPage: 1,
    totalPages,
    percentage: calculateProgressPercentage(1, totalPages),
    lastReadAt: now,
  };
}

export function updateBookProgress(
  book: BookDocument,
  nextPage: number,
  now = new Date().toISOString()
): BookDocument {
  const currentPage = clampPageNumber(nextPage, book.totalPages);
  return {
    ...book,
    updatedAt: now,
    readingProgress: {
      currentPage,
      totalPages: book.totalPages,
      percentage: calculateProgressPercentage(currentPage, book.totalPages),
      lastReadAt: now,
    },
  };
}
