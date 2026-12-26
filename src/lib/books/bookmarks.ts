import { clampPageNumber } from "./progress";
import type { BookBookmark, BookDocument } from "./types";

export interface AddBookmarkResult {
  book: BookDocument;
  added: boolean;
  bookmark?: BookBookmark;
}

export function addBookmarkToBook(
  book: BookDocument,
  pageNumber: number,
  note?: string,
  now = new Date().toISOString()
): AddBookmarkResult {
  const normalizedPage = clampPageNumber(pageNumber, book.totalPages);
  const existing = book.bookmarks.find(
    (item) => item.pageNumber === normalizedPage
  );

  if (existing) {
    return {
      book,
      added: false,
      bookmark: existing,
    };
  }

  const bookmark: BookBookmark = {
    id:
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `bm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    bookId: book.id,
    pageNumber: normalizedPage,
    createdAt: now,
    ...(note?.trim() ? { note: note.trim() } : {}),
  };

  const nextBookmarks = [...book.bookmarks, bookmark].sort(
    (a, b) => a.pageNumber - b.pageNumber
  );

  return {
    book: {
      ...book,
      updatedAt: now,
      bookmarks: nextBookmarks,
    },
    added: true,
    bookmark,
  };
}

export function removeBookmarkFromBook(
  book: BookDocument,
  bookmarkId: string,
  now = new Date().toISOString()
): BookDocument {
  return {
    ...book,
    updatedAt: now,
    bookmarks: book.bookmarks.filter((item) => item.id !== bookmarkId),
  };
}
