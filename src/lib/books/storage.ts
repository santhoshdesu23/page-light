import type { BookDocument } from "./types";

export const BOOKS_DB_NAME = "pagelight-books-db";
export const BOOKS_DB_VERSION = 1;
export const BOOKS_STORE_NAME = "books";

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
      const store = tx.objectStore(BOOKS_STORE_NAME);
      store.put(book);

      tx.oncomplete = () => resolve();
      tx.onerror = () => {
        const err = tx.error;
        if (err?.name === "QuotaExceededError") {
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
      const store = tx.objectStore(BOOKS_STORE_NAME);
      const request = store.get(id);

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
      const store = tx.objectStore(BOOKS_STORE_NAME);
      const request = store.getAll();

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
      const tx = db.transaction(BOOKS_STORE_NAME, "readwrite");
      const store = tx.objectStore(BOOKS_STORE_NAME);
      store.delete(id);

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
