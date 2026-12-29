import { normalizeBookMemory } from "@/lib/memory/history";
import type { BookMemory } from "@/lib/memory/types";
import type { BookCollection, BookDocument, WishlistItem } from "./types";

export const BOOKS_DB_NAME = "pagelight-books-db";
export const BOOKS_DB_VERSION = 3;
export const BOOKS_STORE_NAME = "books";
export const MEMORY_STORE_NAME = "book_memories";
export const COLLECTIONS_STORE_NAME = "collections";
export const WISHLIST_STORE_NAME = "wishlist";

export class BookStorageError extends Error {
  readonly code: "UNAVAILABLE" | "QUOTA_EXCEEDED" | "READ_FAILED" | "WRITE_FAILED";

  constructor(
    code: "UNAVAILABLE" | "QUOTA_EXCEEDED" | "READ_FAILED" | "WRITE_FAILED",
    message: string
  ) {
    super(message);
    this.name = "BookStorageError";
    this.code = code;
  }
}

function resolveIndexedDB(customIdb?: IDBFactory): IDBFactory {
  const idb =
    customIdb ??
    (typeof window !== "undefined" ? window.indexedDB : globalThis.indexedDB);

  if (!idb) {
    throw new BookStorageError(
      "UNAVAILABLE",
      "Browser storage (IndexedDB) is unavailable in this environment."
    );
  }
  return idb;
}

function openBooksDatabase(customIdb?: IDBFactory): Promise<IDBDatabase> {
  const idb = resolveIndexedDB(customIdb);

  return new Promise((resolve, reject) => {
    const request = idb.open(BOOKS_DB_NAME, BOOKS_DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(BOOKS_STORE_NAME)) {
        const store = db.createObjectStore(BOOKS_STORE_NAME, { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt", { unique: false });
      }
      if (!db.objectStoreNames.contains(MEMORY_STORE_NAME)) {
        const memStore = db.createObjectStore(MEMORY_STORE_NAME, {
          keyPath: "bookId",
        });
        memStore.createIndex("updatedAt", "updatedAt", { unique: false });
      }
      if (!db.objectStoreNames.contains(COLLECTIONS_STORE_NAME)) {
        db.createObjectStore(COLLECTIONS_STORE_NAME, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(WISHLIST_STORE_NAME)) {
        db.createObjectStore(WISHLIST_STORE_NAME, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onblocked = () =>
      reject(
        new BookStorageError(
          "UNAVAILABLE",
          "Browser storage is blocked. Close other tabs or allow storage access."
        )
      );
    request.onerror = () =>
      reject(
        new BookStorageError(
          "UNAVAILABLE",
          "Could not open browser book storage."
        )
      );
  });
}

export async function saveBook(
  book: BookDocument,
  customIdb?: IDBFactory
): Promise<void> {
  const db = await openBooksDatabase(customIdb);
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(BOOKS_STORE_NAME, "readwrite");
      tx.objectStore(BOOKS_STORE_NAME).put(book);

      tx.oncomplete = () => resolve();
      tx.onerror = () => {
        if (tx.error?.name === "QuotaExceededError") {
          reject(
            new BookStorageError(
              "QUOTA_EXCEEDED",
              "Browser storage is full. Remove an older book to make space."
            )
          );
          return;
        }
        reject(
          new BookStorageError(
            "WRITE_FAILED",
            "Failed to save the book to browser storage."
          )
        );
      };
      tx.onabort = () =>
        reject(
          new BookStorageError(
            "WRITE_FAILED",
            "Saving the book to browser storage was aborted."
          )
        );
    });
  } finally {
    db.close();
  }
}

export async function getBook(
  id: string,
  customIdb?: IDBFactory
): Promise<BookDocument | null> {
  const db = await openBooksDatabase(customIdb);
  try {
    return await new Promise<BookDocument | null>((resolve, reject) => {
      const tx = db.transaction(BOOKS_STORE_NAME, "readonly");
      const request = tx.objectStore(BOOKS_STORE_NAME).get(id);

      request.onsuccess = () =>
        resolve((request.result as BookDocument | undefined) ?? null);
      request.onerror = () =>
        reject(
          new BookStorageError(
            "READ_FAILED",
            "Failed to load the book from browser storage."
          )
        );
    });
  } finally {
    db.close();
  }
}

export async function listBooks(customIdb?: IDBFactory): Promise<BookDocument[]> {
  const db = await openBooksDatabase(customIdb);
  try {
    const books = await new Promise<BookDocument[]>((resolve, reject) => {
      const tx = db.transaction(BOOKS_STORE_NAME, "readonly");
      const request = tx.objectStore(BOOKS_STORE_NAME).getAll();

      request.onsuccess = () =>
        resolve((request.result as BookDocument[] | undefined) ?? []);
      request.onerror = () =>
        reject(
          new BookStorageError(
            "READ_FAILED",
            "Failed to read your library from browser storage."
          )
        );
    });

    return books.sort((a, b) => {
      const aTime = a.readingProgress?.lastReadAt || a.updatedAt;
      const bTime = b.readingProgress?.lastReadAt || b.updatedAt;
      return bTime.localeCompare(aTime);
    });
  } finally {
    db.close();
  }
}

export async function deleteBook(
  id: string,
  customIdb?: IDBFactory
): Promise<void> {
  const db = await openBooksDatabase(customIdb);
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(
        [BOOKS_STORE_NAME, MEMORY_STORE_NAME, COLLECTIONS_STORE_NAME],
        "readwrite"
      );
      tx.objectStore(BOOKS_STORE_NAME).delete(id);
      tx.objectStore(MEMORY_STORE_NAME).delete(id);

      const colStore = tx.objectStore(COLLECTIONS_STORE_NAME);
      const getAllCols = colStore.getAll();
      getAllCols.onsuccess = () => {
        const cols = (getAllCols.result as BookCollection[] | undefined) ?? [];
        const now = new Date().toISOString();
        for (const col of cols) {
          if (col.bookIds.includes(id)) {
            colStore.put({
              ...col,
              bookIds: col.bookIds.filter((bId) => bId !== id),
              updatedAt: now,
            });
          }
        }
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(
          new BookStorageError(
            "WRITE_FAILED",
            "Failed to delete the book from browser storage."
          )
        );
    });
  } finally {
    db.close();
  }
}

export async function saveBookMemory(
  memory: BookMemory,
  customIdb?: IDBFactory
): Promise<void> {
  const db = await openBooksDatabase(customIdb);
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MEMORY_STORE_NAME, "readwrite");
      tx.objectStore(MEMORY_STORE_NAME).put(memory);

      tx.oncomplete = () => resolve();
      tx.onerror = () => {
        if (tx.error?.name === "QuotaExceededError") {
          reject(
            new BookStorageError(
              "QUOTA_EXCEEDED",
              "Browser storage is full. Remove an older book to make space."
            )
          );
          return;
        }
        reject(
          new BookStorageError(
            "WRITE_FAILED",
            "Failed to save reading memory to browser storage."
          )
        );
      };
    });
  } finally {
    db.close();
  }
}

export async function getBookMemory(
  bookId: string,
  customIdb?: IDBFactory
): Promise<BookMemory | null> {
  const db = await openBooksDatabase(customIdb);
  try {
    return await new Promise<BookMemory | null>((resolve, reject) => {
      const tx = db.transaction(MEMORY_STORE_NAME, "readonly");
      const request = tx.objectStore(MEMORY_STORE_NAME).get(bookId);

      request.onsuccess = () => {
        const raw = request.result as Partial<BookMemory> | undefined;
        resolve(raw ? normalizeBookMemory(raw, bookId) : null);
      };
      request.onerror = () =>
        reject(
          new BookStorageError(
            "READ_FAILED",
            "Failed to load reading memory from browser storage."
          )
        );
    });
  } finally {
    db.close();
  }
}

export async function listBookMemories(
  customIdb?: IDBFactory
): Promise<Record<string, BookMemory>> {
  const db = await openBooksDatabase(customIdb);
  try {
    const items = await new Promise<BookMemory[]>((resolve, reject) => {
      const tx = db.transaction(MEMORY_STORE_NAME, "readonly");
      const request = tx.objectStore(MEMORY_STORE_NAME).getAll();

      request.onsuccess = () =>
        resolve((request.result as BookMemory[] | undefined) ?? []);
      request.onerror = () =>
        reject(
          new BookStorageError(
            "READ_FAILED",
            "Failed to load reading memories from browser storage."
          )
        );
    });

    const map: Record<string, BookMemory> = {};
    for (const item of items) {
      if (item?.bookId) {
        map[item.bookId] = normalizeBookMemory(item, item.bookId);
      }
    }
    return map;
  } finally {
    db.close();
  }
}

export async function saveCollection(
  collection: BookCollection,
  customIdb?: IDBFactory
): Promise<void> {
  const db = await openBooksDatabase(customIdb);
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(COLLECTIONS_STORE_NAME, "readwrite");
      tx.objectStore(COLLECTIONS_STORE_NAME).put(collection);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(
          new BookStorageError(
            "WRITE_FAILED",
            "Failed to save collection to browser storage."
          )
        );
    });
  } finally {
    db.close();
  }
}

export async function listCollections(
  customIdb?: IDBFactory
): Promise<BookCollection[]> {
  const db = await openBooksDatabase(customIdb);
  try {
    const items = await new Promise<BookCollection[]>((resolve, reject) => {
      const tx = db.transaction(COLLECTIONS_STORE_NAME, "readonly");
      const request = tx.objectStore(COLLECTIONS_STORE_NAME).getAll();
      request.onsuccess = () =>
        resolve((request.result as BookCollection[] | undefined) ?? []);
      request.onerror = () =>
        reject(
          new BookStorageError(
            "READ_FAILED",
            "Failed to load collections from browser storage."
          )
        );
    });
    return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } finally {
    db.close();
  }
}

export async function deleteCollection(
  id: string,
  customIdb?: IDBFactory
): Promise<void> {
  const db = await openBooksDatabase(customIdb);
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(COLLECTIONS_STORE_NAME, "readwrite");
      tx.objectStore(COLLECTIONS_STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(
          new BookStorageError(
            "WRITE_FAILED",
            "Failed to delete collection from browser storage."
          )
        );
    });
  } finally {
    db.close();
  }
}

export async function saveWishlistItem(
  item: WishlistItem,
  customIdb?: IDBFactory
): Promise<void> {
  const db = await openBooksDatabase(customIdb);
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(WISHLIST_STORE_NAME, "readwrite");
      tx.objectStore(WISHLIST_STORE_NAME).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(
          new BookStorageError(
            "WRITE_FAILED",
            "Failed to save wishlist item to browser storage."
          )
        );
    });
  } finally {
    db.close();
  }
}

export async function listWishlistItems(
  customIdb?: IDBFactory
): Promise<WishlistItem[]> {
  const db = await openBooksDatabase(customIdb);
  try {
    const items = await new Promise<WishlistItem[]>((resolve, reject) => {
      const tx = db.transaction(WISHLIST_STORE_NAME, "readonly");
      const request = tx.objectStore(WISHLIST_STORE_NAME).getAll();
      request.onsuccess = () =>
        resolve((request.result as WishlistItem[] | undefined) ?? []);
      request.onerror = () =>
        reject(
          new BookStorageError(
            "READ_FAILED",
            "Failed to load wishlist from browser storage."
          )
        );
    });
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } finally {
    db.close();
  }
}

export async function deleteWishlistItem(
  id: string,
  customIdb?: IDBFactory
): Promise<void> {
  const db = await openBooksDatabase(customIdb);
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(WISHLIST_STORE_NAME, "readwrite");
      tx.objectStore(WISHLIST_STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(
          new BookStorageError(
            "WRITE_FAILED",
            "Failed to delete wishlist item from browser storage."
          )
        );
    });
  } finally {
    db.close();
  }
}
