import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import { addBookmarkToBook, removeBookmarkFromBook } from "@/lib/books/bookmarks";
import {
  DEFAULT_PREFERENCES,
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
  loadPreferences,
  savePreferences,
} from "@/lib/books/preferences";
import {
  calculateProgressPercentage,
  createInitialProgress,
  updateBookProgress,
} from "@/lib/books/progress";
import { deleteBook, getBook, listBooks, saveBook } from "@/lib/books/storage";
import type { BookDocument } from "@/lib/books/types";

function makeSampleBook(id: string, totalPages = 10): BookDocument {
  const now = "2026-12-26T10:00:00.000Z";
  return {
    id,
    title: `Book ${id}`,
    originalFileName: `${id}.txt`,
    format: "txt",
    fileSize: 1200,
    importedAt: now,
    updatedAt: now,
    totalPages,
    pages: Array.from({ length: totalPages }, (_, idx) => ({
      pageNumber: idx + 1,
      content: `Content for page ${idx + 1}`,
    })),
    readingProgress: createInitialProgress(totalPages, now),
    bookmarks: [],
  };
}

describe("progress & bookmarks", () => {
  it("calculates and clamps progress percentage accurately", () => {
    expect(calculateProgressPercentage(1, 10)).toBe(10);
    expect(calculateProgressPercentage(5, 10)).toBe(50);
    expect(calculateProgressPercentage(10, 10)).toBe(100);
    expect(calculateProgressPercentage(99, 10)).toBe(100);
    expect(calculateProgressPercentage(-3, 10)).toBe(10);

    const book = makeSampleBook("b1", 4);
    const updated = updateBookProgress(book, 3, "2026-12-26T11:00:00.000Z");
    expect(updated.readingProgress.currentPage).toBe(3);
    expect(updated.readingProgress.percentage).toBe(75);
  });

  it("adds, prevents duplicate, and removes bookmarks", () => {
    const book = makeSampleBook("b1", 10);
    const first = addBookmarkToBook(book, 4);
    expect(first.added).toBe(true);
    expect(first.book.bookmarks).toHaveLength(1);

    const duplicate = addBookmarkToBook(first.book, 4);
    expect(duplicate.added).toBe(false);
    expect(duplicate.book.bookmarks).toHaveLength(1);

    const second = addBookmarkToBook(first.book, 2);
    expect(second.book.bookmarks.map((b) => b.pageNumber)).toEqual([2, 4]);

    const removed = removeBookmarkFromBook(
      second.book,
      second.book.bookmarks[0].id
    );
    expect(removed.bookmarks).toHaveLength(1);
    expect(removed.bookmarks[0].pageNumber).toBe(4);
  });
});

describe("reading preferences persistence", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("persists and restores font size, line spacing, and theme with clamping", () => {
    expect(loadPreferences()).toEqual(DEFAULT_PREFERENCES);

    savePreferences({
      fontSize: 40,
      lineSpacing: "relaxed",
      theme: "sepia",
    });

    expect(loadPreferences()).toEqual({
      fontSize: MAX_FONT_SIZE,
      lineSpacing: "relaxed",
      theme: "sepia",
    });

    savePreferences({
      fontSize: 8,
      lineSpacing: "compact",
      theme: "high-contrast",
    });

    expect(loadPreferences()).toEqual({
      fontSize: MIN_FONT_SIZE,
      lineSpacing: "compact",
      theme: "high-contrast",
    });
  });
});

describe("IndexedDB book storage", () => {
  it("saves, restores progress/bookmarks separately per book, and deletes cleanly", async () => {
    const idb = new IDBFactory();

    const bookA = updateBookProgress(makeSampleBook("a", 10), 6, "2026-12-26T12:00:00.000Z");
    const bookAWithBm = addBookmarkToBook(bookA, 6).book;
    const bookB = updateBookProgress(makeSampleBook("b", 5), 2, "2026-12-26T12:05:00.000Z");

    await saveBook(bookAWithBm, idb);
    await saveBook(bookB, idb);

    const all = await listBooks(idb);
    expect(all.map((b) => b.id)).toEqual(["b", "a"]);

    const restoredA = await getBook("a", idb);
    expect(restoredA?.readingProgress.currentPage).toBe(6);
    expect(restoredA?.bookmarks).toHaveLength(1);

    const restoredB = await getBook("b", idb);
    expect(restoredB?.readingProgress.currentPage).toBe(2);
    expect(restoredB?.bookmarks).toHaveLength(0);

    await deleteBook("a", idb);
    expect(await getBook("a", idb)).toBeNull();
    expect((await listBooks(idb)).map((b) => b.id)).toEqual(["b"]);
  });
});
