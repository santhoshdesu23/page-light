import type {
  BookCollection,
  BookDocument,
  WishlistItem,
  WishlistStatus,
} from "./types";

function makeId(prefix: string): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// --- Archives ---

export function isBookArchived(book: BookDocument): boolean {
  return Boolean(book.archived);
}

export function archiveBookRecord(
  book: BookDocument,
  now = new Date().toISOString()
): BookDocument {
  return {
    ...book,
    archived: true,
    archivedAt: now,
    updatedAt: now,
  };
}

export function restoreBookRecord(
  book: BookDocument,
  now = new Date().toISOString()
): BookDocument {
  const next = { ...book, archived: false, updatedAt: now };
  delete next.archivedAt;
  return next;
}

// --- Collections ---

export function createCollectionRecord(
  name: string,
  description?: string,
  now = new Date().toISOString()
): BookCollection {
  const trimmedName = name.trim();
  if (!trimmedName) {
    throw new Error("Collection name cannot be empty.");
  }
  const trimmedDesc = description?.trim();
  return {
    id: makeId("col"),
    name: trimmedName,
    ...(trimmedDesc ? { description: trimmedDesc } : {}),
    bookIds: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function renameCollectionRecord(
  collection: BookCollection,
  name: string,
  description?: string,
  now = new Date().toISOString()
): BookCollection {
  const trimmedName = name.trim();
  if (!trimmedName) {
    throw new Error("Collection name cannot be empty.");
  }
  const trimmedDesc = description?.trim();
  return {
    ...collection,
    name: trimmedName,
    description: trimmedDesc || undefined,
    updatedAt: now,
  };
}

export function addBookToCollectionRecord(
  collection: BookCollection,
  bookId: string,
  now = new Date().toISOString()
): BookCollection {
  if (collection.bookIds.includes(bookId)) {
    return collection;
  }
  return {
    ...collection,
    bookIds: [...collection.bookIds, bookId],
    updatedAt: now,
  };
}

export function removeBookFromCollectionRecord(
  collection: BookCollection,
  bookId: string,
  now = new Date().toISOString()
): BookCollection {
  if (!collection.bookIds.includes(bookId)) {
    return collection;
  }
  return {
    ...collection,
    bookIds: collection.bookIds.filter((id) => id !== bookId),
    updatedAt: now,
  };
}

// --- Wishlist ---

export function findDuplicateWishlistItem(
  items: readonly WishlistItem[],
  candidate: { title: string; storyId?: string }
): WishlistItem | undefined {
  if (candidate.storyId) {
    const byStory = items.find((i) => i.storyId === candidate.storyId);
    if (byStory) return byStory;
  }
  const normalizedTitle = candidate.title.trim().toLowerCase();
  return items.find((i) => i.title.trim().toLowerCase() === normalizedTitle);
}

export function createWishlistItemRecord(
  input: {
    title: string;
    author?: string;
    description?: string;
    storyId?: string;
    notes?: string;
    status?: WishlistStatus;
  },
  existingItems: readonly WishlistItem[],
  now = new Date().toISOString()
): { item: WishlistItem; duplicate: boolean } {
  const trimmedTitle = input.title.trim();
  if (!trimmedTitle) {
    throw new Error("Wishlist title cannot be empty.");
  }

  const duplicate = findDuplicateWishlistItem(existingItems, {
    title: trimmedTitle,
    storyId: input.storyId,
  });
  if (duplicate) {
    return { item: duplicate, duplicate: true };
  }

  const item: WishlistItem = {
    id: makeId("wish"),
    title: trimmedTitle,
    ...(input.author?.trim() ? { author: input.author.trim() } : {}),
    ...(input.description?.trim()
      ? { description: input.description.trim() }
      : {}),
    ...(input.storyId ? { storyId: input.storyId } : {}),
    ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
    createdAt: now,
    status: input.status ?? "Want to Read",
  };

  return { item, duplicate: false };
}

export function updateWishlistItemStatus(
  item: WishlistItem,
  status: WishlistStatus
): WishlistItem {
  return {
    ...item,
    status,
  };
}
