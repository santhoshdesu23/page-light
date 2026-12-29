import { normalizeBookMemory } from "@/lib/memory/history";
import type { BookMemory } from "@/lib/memory/types";
import type { BookCollection, BookDocument, WishlistItem } from "./types";

export const BOOKS_DB_NAME = "pagelight-books-db";
export const BOOKS_DB_VERSION = 4;
export const BOOKS_STORE_NAME = "books";
export const MEMORY_STORE_NAME = "book_memories";
export const COLLECTIONS_STORE_NAME = "collections";
export const WISHLIST_STORE_NAME = "wishlist";
export const COACH_SESSIONS_STORE = "reading_coach_sessions";
export const VOCABULARY_STORE = "saved_vocabulary";
export const READING_ACTIVITY_STORE = "reading_activity";
export const READING_META_STORE = "reading_meta";
export const BILINGUAL_CACHE_STORE = "bilingual_cache";
export const STORY_WORLD_STORE = "story_world";
export const ADAPTIVE_CACHE_STORE = "adaptive_cache";
export const DISCUSSION_SESSIONS_STORE = "discussion_sessions";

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
      if (!db.objectStoreNames.contains(COACH_SESSIONS_STORE)) {
        const s = db.createObjectStore(COACH_SESSIONS_STORE, { keyPath: "id" });
        s.createIndex("bookId", "bookId", { unique: false });
      }
      if (!db.objectStoreNames.contains(VOCABULARY_STORE)) {
        const s = db.createObjectStore(VOCABULARY_STORE, { keyPath: "id" });
        s.createIndex("bookId", "bookId", { unique: false });
      }
      if (!db.objectStoreNames.contains(READING_ACTIVITY_STORE)) {
        db.createObjectStore(READING_ACTIVITY_STORE, { keyPath: "date" });
      }
      if (!db.objectStoreNames.contains(READING_META_STORE)) {
        db.createObjectStore(READING_META_STORE, { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains(BILINGUAL_CACHE_STORE)) {
        const s = db.createObjectStore(BILINGUAL_CACHE_STORE, {
          keyPath: "cacheKey",
        });
        s.createIndex("bookId", "bookId", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORY_WORLD_STORE)) {
        db.createObjectStore(STORY_WORLD_STORE, { keyPath: "bookId" });
      }
      if (!db.objectStoreNames.contains(ADAPTIVE_CACHE_STORE)) {
        const s = db.createObjectStore(ADAPTIVE_CACHE_STORE, {
          keyPath: "cacheKey",
        });
        s.createIndex("bookId", "bookId", { unique: false });
      }
      if (!db.objectStoreNames.contains(DISCUSSION_SESSIONS_STORE)) {
        const s = db.createObjectStore(DISCUSSION_SESSIONS_STORE, {
          keyPath: "id",
        });
        s.createIndex("bookId", "bookId", { unique: false });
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
        [
          BOOKS_STORE_NAME,
          MEMORY_STORE_NAME,
          COLLECTIONS_STORE_NAME,
          COACH_SESSIONS_STORE,
          VOCABULARY_STORE,
          BILINGUAL_CACHE_STORE,
          STORY_WORLD_STORE,
          ADAPTIVE_CACHE_STORE,
          DISCUSSION_SESSIONS_STORE,
        ],
        "readwrite"
      );
      tx.objectStore(BOOKS_STORE_NAME).delete(id);
      tx.objectStore(MEMORY_STORE_NAME).delete(id);
      tx.objectStore(STORY_WORLD_STORE).delete(id);

      const deleteByBookIndex = (storeName: string, keyProp: string) => {
        const store = tx.objectStore(storeName);
        const req = store.index("bookId").getAll(id);
        req.onsuccess = () => {
          const rows = (req.result as Array<Record<string, unknown>>) ?? [];
          for (const row of rows) {
            const k = row[keyProp];
            if (typeof k === "string") store.delete(k);
          }
        };
      };

      deleteByBookIndex(COACH_SESSIONS_STORE, "id");
      deleteByBookIndex(VOCABULARY_STORE, "id");
      deleteByBookIndex(BILINGUAL_CACHE_STORE, "cacheKey");
      deleteByBookIndex(ADAPTIVE_CACHE_STORE, "cacheKey");
      deleteByBookIndex(DISCUSSION_SESSIONS_STORE, "id");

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

export async function putRecord<T>(
  storeName: string,
  record: T,
  customIdb?: IDBFactory
): Promise<void> {
  const db = await openBooksDatabase(customIdb);
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(
          new BookStorageError("WRITE_FAILED", `Failed to save to ${storeName}.`)
        );
    });
  } finally {
    db.close();
  }
}

export async function getRecord<T>(
  storeName: string,
  key: string,
  customIdb?: IDBFactory
): Promise<T | null> {
  const db = await openBooksDatabase(customIdb);
  try {
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(storeName, "readonly");
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () =>
        reject(
          new BookStorageError("READ_FAILED", `Failed to read from ${storeName}.`)
        );
    });
  } finally {
    db.close();
  }
}

export async function getAllRecords<T>(
  storeName: string,
  customIdb?: IDBFactory
): Promise<T[]> {
  const db = await openBooksDatabase(customIdb);
  try {
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(storeName, "readonly");
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve((req.result as T[] | undefined) ?? []);
      req.onerror = () =>
        reject(
          new BookStorageError("READ_FAILED", `Failed to list ${storeName}.`)
        );
    });
  } finally {
    db.close();
  }
}

export async function deleteRecord(
  storeName: string,
  key: string,
  customIdb?: IDBFactory
): Promise<void> {
  const db = await openBooksDatabase(customIdb);
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(
          new BookStorageError(
            "WRITE_FAILED",
            `Failed to delete from ${storeName}.`
          )
        );
    });
  } finally {
    db.close();
  }
}
