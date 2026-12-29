import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it } from "vitest";
import { addBookmarkToBook } from "@/lib/books/bookmarks";
import {
  addBookToCollectionRecord,
  archiveBookRecord,
  createCollectionRecord,
  createWishlistItemRecord,
  isBookArchived,
  removeBookFromCollectionRecord,
  renameCollectionRecord,
  restoreBookRecord,
  updateWishlistItemStatus,
} from "@/lib/books/library-management";
import { createInitialProgress, updateBookProgress } from "@/lib/books/progress";
import {
  deleteBook,
  deleteCollection,
  deleteWishlistItem,
  getBook,
  getBookMemory,
  listCollections,
  listWishlistItems,
  saveBook,
  saveBookMemory,
  saveCollection,
  saveWishlistItem,
} from "@/lib/books/storage";
import type { BookDocument } from "@/lib/books/types";
import { createEmptyMemory, recordPageVisit } from "@/lib/memory/history";

function makeBook(id: string): BookDocument {
  const now = "2026-12-29T10:00:00.000Z";
  return {
    id,
    title: `Book ${id}`,
    originalFileName: `${id}.txt`,
    format: "txt",
    fileSize: 1000,
    importedAt: now,
    updatedAt: now,
    totalPages: 5,
    pages: Array.from({ length: 5 }, (_, i) => ({
      pageNumber: i + 1,
      content: `Page ${i + 1}`,
    })),
    readingProgress: createInitialProgress(5, now),
    bookmarks: [],
  };
}

describe("archives, collections, and wishlist domain logic", () => {
  it("archives and restores books while preserving progress and bookmarks", () => {
    let book = updateBookProgress(makeBook("b1"), 3);
    book = addBookmarkToBook(book, 3).book;

    const archived = archiveBookRecord(book);
    expect(isBookArchived(archived)).toBe(true);
    expect(archived.readingProgress.currentPage).toBe(3);
    expect(archived.bookmarks).toHaveLength(1);

    const restored = restoreBookRecord(archived);
    expect(isBookArchived(restored)).toBe(false);
    expect(restored.readingProgress.currentPage).toBe(3);
    expect(restored.bookmarks).toHaveLength(1);
  });

  it("creates, renames, adds/removes books in collections without duplicates", () => {
    let col = createCollectionRecord("Fiction", "Evening reads");
    expect(col.name).toBe("Fiction");

    col = renameCollectionRecord(col, "Favourite Fiction", "Top picks");
    expect(col.name).toBe("Favourite Fiction");
    expect(col.description).toBe("Top picks");

    col = addBookToCollectionRecord(col, "b1");
    col = addBookToCollectionRecord(col, "b1"); // duplicate prevented
    col = addBookToCollectionRecord(col, "b2");
    expect(col.bookIds).toEqual(["b1", "b2"]);

    col = removeBookFromCollectionRecord(col, "b1");
    expect(col.bookIds).toEqual(["b2"]);
  });

  it("creates wishlist items, prevents duplicates, and updates status", () => {
    const first = createWishlistItemRecord(
      { title: "Atomic Habits", author: "James Clear" },
      []
    );
    expect(first.duplicate).toBe(false);

    const dup = createWishlistItemRecord(
      { title: "atomic habits" },
      [first.item]
    );
    expect(dup.duplicate).toBe(true);

    const updated = updateWishlistItemStatus(first.item, "Completed");
    expect(updated.status).toBe("Completed");
  });
});

describe("IndexedDB v3 migration and cross-store integrity", () => {
  it("persists collections and wishlist, preserves BookMemory, and cleans collection refs on deleteBook", async () => {
    const idb = new IDBFactory();

    const book = makeBook("b1");
    const memory = recordPageVisit(createEmptyMemory("b1"), 2);
    await saveBook(book, idb);
    await saveBookMemory(memory, idb);

    let col1 = addBookToCollectionRecord(
      createCollectionRecord("AI & Tech"),
      "b1"
    );
    const col2 = addBookToCollectionRecord(
      createCollectionRecord("Weekend Reading"),
      "b1"
    );
    await saveCollection(col1, idb);
    await saveCollection(col2, idb);

    const wish = createWishlistItemRecord(
      { title: "The Greenhouse on Europa Seven", storyId: "garden-on-europa-seven" },
      []
    ).item;
    await saveWishlistItem(wish, idb);

    expect(await listCollections(idb)).toHaveLength(2);
    expect(await listWishlistItems(idb)).toHaveLength(1);
    expect((await getBookMemory("b1", idb))?.pageVisits[2]).toBeDefined();

    // Deleting collection does not delete the book
    await deleteCollection(col2.id, idb);
    expect(await getBook("b1", idb)).not.toBeNull();

    // Deleting book removes book, memory, and collection membership
    await deleteBook("b1", idb);
    expect(await getBook("b1", idb)).toBeNull();
    expect(await getBookMemory("b1", idb)).toBeNull();

    const remainingCols = await listCollections(idb);
    col1 = remainingCols[0];
    expect(col1.bookIds).toEqual([]);

    await deleteWishlistItem(wish.id, idb);
    expect(await listWishlistItems(idb)).toEqual([]);
  });
});
