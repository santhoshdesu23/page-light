import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it } from "vitest";
import { createInitialProgress } from "@/lib/books/progress";
import {
  deleteBook,
  getBookMemory,
  listBookMemories,
  saveBook,
  saveBookMemory,
} from "@/lib/books/storage";
import type { BookDocument } from "@/lib/books/types";
import {
  createEmptyMemory,
  getEligibleVisitedPages,
  normalizeBookMemory,
  recordPageVisit,
  togglePageMarkedAsRead,
} from "@/lib/memory/history";

function makeBook(id: string): BookDocument {
  const now = "2026-12-27T10:00:00.000Z";
  return {
    id,
    title: `Book ${id}`,
    originalFileName: `${id}.txt`,
    format: "txt",
    fileSize: 500,
    importedAt: now,
    updatedAt: now,
    totalPages: 25,
    pages: Array.from({ length: 25 }, (_, idx) => ({
      pageNumber: idx + 1,
      content: `Page ${idx + 1} content.`,
    })),
    readingProgress: createInitialProgress(25, now),
    bookmarks: [],
  };
}

describe("reading history & spoiler-safe eligibility", () => {
  it("records visits, increments visitCount, and does not mark skipped pages as visited", () => {
    let mem = createEmptyMemory("book-1", "2026-12-27T10:00:00.000Z");
    mem = recordPageVisit(mem, 1, "2026-12-27T10:01:00.000Z");
    mem = recordPageVisit(mem, 2, "2026-12-27T10:02:00.000Z");
    mem = recordPageVisit(mem, 2, "2026-12-27T10:03:00.000Z");
    // Jump directly to page 20
    mem = recordPageVisit(mem, 20, "2026-12-27T10:04:00.000Z");

    expect(mem.pageVisits[2].visitCount).toBe(2);
    expect(mem.pageVisits[10]).toBeUndefined();
    expect(getEligibleVisitedPages(mem, 20)).toEqual([1, 2, 20]);
    // If user goes back to page 2, page 20 is excluded (spoiler protection)
    expect(getEligibleVisitedPages(mem, 2)).toEqual([1, 2]);
  });

  it("supports manual Mark as read and normalizes legacy memory objects", () => {
    let mem = createEmptyMemory("book-1");
    mem = togglePageMarkedAsRead(mem, 3);
    expect(mem.pageVisits[3].markedAsRead).toBe(true);

    const normalized = normalizeBookMemory({ bookId: "legacy-1" }, "legacy-1");
    expect(normalized.bookId).toBe("legacy-1");
    expect(normalized.pageVisits).toEqual({});
    expect(normalized.sectionSummaries).toEqual([]);
  });
});

describe("BookMemory IndexedDB persistence", () => {
  it("keeps memories separate per book and deletes memory when book is deleted", async () => {
    const idb = new IDBFactory();
    const bookA = makeBook("a");
    const bookB = makeBook("b");

    await saveBook(bookA, idb);
    await saveBook(bookB, idb);

    const memA = recordPageVisit(createEmptyMemory("a"), 4);
    const memB = recordPageVisit(createEmptyMemory("b"), 9);

    await saveBookMemory(memA, idb);
    await saveBookMemory(memB, idb);

    expect((await getBookMemory("a", idb))?.pageVisits[4]).toBeDefined();
    expect((await getBookMemory("a", idb))?.pageVisits[9]).toBeUndefined();
    expect((await getBookMemory("b", idb))?.pageVisits[9]).toBeDefined();

    const allMemories = await listBookMemories(idb);
    expect(Object.keys(allMemories).sort()).toEqual(["a", "b"]);

    await deleteBook("a", idb);
    expect(await getBookMemory("a", idb)).toBeNull();
    expect(await getBookMemory("b", idb)).not.toBeNull();
  });
});
