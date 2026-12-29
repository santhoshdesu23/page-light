"use client";

import { useState } from "react";
import { Archive, BookMarked, Loader2 } from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import type {
  BookCollection,
  BookDocument,
  WishlistItem,
  WishlistStatus,
} from "@/lib/books/types";
import type { BookMemory } from "@/lib/memory/types";
import { BookCard } from "./BookCard";
import { BookUpload } from "./BookUpload";
import { CollectionsView } from "./CollectionsView";
import { WishlistView } from "./WishlistView";

type LibraryTab = "all" | "collections" | "wishlist" | "archived";

interface BookLibraryProps {
  books: BookDocument[];
  memories?: Record<string, BookMemory>;
  collections?: BookCollection[];
  wishlist?: WishlistItem[];
  isLoading: boolean;
  storageError: string | null;
  onBookImported: (book: BookDocument) => void;
  onOpenBook: (book: BookDocument) => void;
  onArchiveBook?: (bookId: string) => void;
  onRestoreBook?: (bookId: string) => void;
  onDeleteBook: (bookId: string) => void;
  onCreateCollection?: (name: string, description?: string) => void;
  onRenameCollection?: (
    collectionId: string,
    name: string,
    description?: string
  ) => void;
  onDeleteCollection?: (collectionId: string) => void;
  onAddBookToCollection?: (collectionId: string, bookId: string) => void;
  onRemoveBookFromCollection?: (collectionId: string, bookId: string) => void;
  onToggleBookCollection?: (collectionId: string, bookId: string) => void;
  onAddManualWishlist?: (input: {
    title: string;
    author?: string;
    notes?: string;
  }) => { duplicate: boolean };
  onUpdateWishlistStatus?: (itemId: string, status: WishlistStatus) => void;
  onRemoveWishlistItem?: (itemId: string) => void;
  onMoveWishlistStoryToLibrary?: (item: WishlistItem) => void;
}

export function BookLibrary({
  books,
  memories,
  collections = [],
  wishlist = [],
  isLoading,
  storageError,
  onBookImported,
  onOpenBook,
  onArchiveBook,
  onRestoreBook,
  onDeleteBook,
  onCreateCollection,
  onRenameCollection,
  onDeleteCollection,
  onAddBookToCollection,
  onRemoveBookFromCollection,
  onToggleBookCollection,
  onAddManualWishlist,
  onUpdateWishlistStatus,
  onRemoveWishlistItem,
  onMoveWishlistStoryToLibrary,
}: BookLibraryProps) {
  const [activeTab, setActiveTab] = useState<LibraryTab>("all");

  const { dict } = useI18n();
  const activeBooks = books.filter((b) => !b.archived);
  const archivedBooks = books.filter((b) => Boolean(b.archived));

  const tabs: Array<{ id: LibraryTab; label: string; count: number }> = [
    { id: "all", label: dict.library.allBooks, count: activeBooks.length },
    { id: "collections", label: dict.library.collections, count: collections.length },
    { id: "wishlist", label: dict.library.wishlist, count: wishlist.length },
    { id: "archived", label: dict.library.archived, count: archivedBooks.length },
  ];

  return (
    <section
      id="my-books"
      aria-labelledby="my-books-heading"
      className="mx-auto w-full max-w-5xl px-4 pb-10 sm:px-6"
    >
      <div className="space-y-6">
        <BookUpload onBookImported={onBookImported} onOpenBook={onOpenBook} />

        <div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2
                id="my-books-heading"
                className="text-2xl font-bold tracking-tight text-[var(--pl-fg)]"
              >
                {dict.library.title}
              </h2>
              <p className="mt-0.5 text-sm text-[var(--pl-muted)]">
                {dict.library.subtitle}
              </p>
            </div>

            <div
              role="tablist"
              aria-label="My Books sections"
              className="flex flex-wrap gap-1.5"
            >
              {tabs.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? "bg-[var(--pl-accent)] text-[var(--pl-accent-fg)]"
                        : "border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)]"
                    }`}
                  >
                    {tab.label} ({tab.count})
                  </button>
                );
              })}
            </div>
          </div>

          {storageError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-[var(--pl-danger-border)] bg-[var(--pl-danger-bg)] p-4 text-sm text-[var(--pl-danger-fg)]"
            >
              {storageError}
            </div>
          )}

          {isLoading ? (
            <div className="mt-4 flex items-center justify-center rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] py-12">
              <Loader2
                className="h-5 w-5 animate-spin text-[var(--pl-accent)]"
                aria-hidden="true"
              />
              <span className="ml-2.5 text-sm text-[var(--pl-muted)]">
                Loading your books...
              </span>
            </div>
          ) : (
            <div className="mt-4">
              {activeTab === "all" &&
                (activeBooks.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] px-6 py-12 text-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--pl-surface-muted)] text-[var(--pl-accent)]">
                      <BookMarked className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 text-base font-semibold text-[var(--pl-fg)]">
                      Your reading journey starts here.
                    </h3>
                    <p className="mt-1 max-w-md text-sm text-[var(--pl-muted)]">
                      Upload your first book above or explore curated stories
                      below.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {activeBooks.map((book) => (
                      <BookCard
                        key={book.id}
                        book={book}
                        memory={memories?.[book.id]}
                        collections={collections}
                        onOpen={onOpenBook}
                        onArchive={onArchiveBook}
                        onToggleCollection={onToggleBookCollection}
                        onDelete={onDeleteBook}
                      />
                    ))}
                  </div>
                ))}

              {activeTab === "collections" &&
                onCreateCollection &&
                onRenameCollection &&
                onDeleteCollection &&
                onAddBookToCollection &&
                onRemoveBookFromCollection && (
                  <CollectionsView
                    collections={collections}
                    books={books}
                    onCreateCollection={onCreateCollection}
                    onRenameCollection={onRenameCollection}
                    onDeleteCollection={onDeleteCollection}
                    onAddBookToCollection={onAddBookToCollection}
                    onRemoveBookFromCollection={onRemoveBookFromCollection}
                    onOpenBook={onOpenBook}
                  />
                )}

              {activeTab === "wishlist" &&
                onAddManualWishlist &&
                onUpdateWishlistStatus &&
                onRemoveWishlistItem &&
                onMoveWishlistStoryToLibrary && (
                  <WishlistView
                    items={wishlist}
                    onAddManualItem={onAddManualWishlist}
                    onUpdateStatus={onUpdateWishlistStatus}
                    onRemoveItem={onRemoveWishlistItem}
                    onMoveStoryToLibrary={onMoveWishlistStoryToLibrary}
                  />
                )}

              {activeTab === "archived" &&
                (archivedBooks.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] px-6 py-12 text-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--pl-surface-muted)] text-[var(--pl-accent)]">
                      <Archive className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 text-base font-semibold text-[var(--pl-fg)]">
                      No archived books.
                    </h3>
                    <p className="mt-1 max-w-md text-sm text-[var(--pl-muted)]">
                      Books you archive stay safe here with their progress,
                      bookmarks, and AI memory intact.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {archivedBooks.map((book) => (
                      <BookCard
                        key={book.id}
                        book={book}
                        memory={memories?.[book.id]}
                        isArchivedView
                        onOpen={onOpenBook}
                        onRestore={onRestoreBook}
                        onDelete={onDeleteBook}
                      />
                    ))}
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
