"use client";

import { useState, type FormEvent } from "react";
import {
  ArrowLeft,
  BookOpen,
  Edit3,
  FolderOpen,
  FolderPlus,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type { BookCollection, BookDocument } from "@/lib/books/types";

interface CollectionsViewProps {
  collections: BookCollection[];
  books: BookDocument[];
  onCreateCollection: (name: string, description?: string) => void;
  onRenameCollection: (
    collectionId: string,
    name: string,
    description?: string
  ) => void;
  onDeleteCollection: (collectionId: string) => void;
  onAddBookToCollection: (collectionId: string, bookId: string) => void;
  onRemoveBookFromCollection: (collectionId: string, bookId: string) => void;
  onOpenBook: (book: BookDocument) => void;
}

export function CollectionsView({
  collections,
  books,
  onCreateCollection,
  onRenameCollection,
  onDeleteCollection,
  onAddBookToCollection,
  onRemoveBookFromCollection,
  onOpenBook,
}: CollectionsViewProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedCollectionId, setSelectedCollectionId] = useState<
    string | null
  >(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [bookToAdd, setBookToAdd] = useState("");

  const activeBooks = books.filter((b) => !b.archived);
  const selectedCollection =
    collections.find((c) => c.id === selectedCollectionId) ?? null;

  function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!name.trim()) return;
    onCreateCollection(name.trim(), description.trim() || undefined);
    setName("");
    setDescription("");
  }

  function startEditing(col: BookCollection) {
    setEditingId(col.id);
    setEditName(col.name);
    setEditDesc(col.description ?? "");
  }

  function handleRenameSubmit(e: FormEvent<HTMLFormElement>, colId: string) {
    e.preventDefault();
    if (!editName.trim()) return;
    onRenameCollection(colId, editName.trim(), editDesc.trim() || undefined);
    setEditingId(null);
  }

  if (selectedCollection) {
    const memberBooks = activeBooks.filter((b) =>
      selectedCollection.bookIds.includes(b.id)
    );
    const availableToAdd = activeBooks.filter(
      (b) => !selectedCollection.bookIds.includes(b.id)
    );

    return (
      <div className="space-y-4 rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--pl-border)] pb-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedCollectionId(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--pl-fg)] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>All Collections</span>
            </button>
            <div>
              <h3 className="text-lg font-bold text-[var(--pl-fg)]">
                {selectedCollection.name}
              </h3>
              {selectedCollection.description && (
                <p className="text-xs text-[var(--pl-muted)]">
                  {selectedCollection.description}
                </p>
              )}
            </div>
          </div>

          <span className="rounded-full bg-[var(--pl-accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--pl-accent)]">
            {memberBooks.length} {memberBooks.length === 1 ? "book" : "books"}
          </span>
        </div>

        {availableToAdd.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] p-3">
            <label htmlFor="collection-add-book-select" className="sr-only">
              Select a book to add
            </label>
            <select
              id="collection-add-book-select"
              value={bookToAdd}
              onChange={(e) => setBookToAdd(e.target.value)}
              className="flex-1 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3 py-2 text-xs text-[var(--pl-fg)]"
            >
              <option value="">Choose a book from My Books...</option>
              {availableToAdd.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!bookToAdd}
              onClick={() => {
                if (!bookToAdd) return;
                onAddBookToCollection(selectedCollection.id, bookToAdd);
                setBookToAdd("");
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--pl-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--pl-accent-fg)] hover:bg-[var(--pl-accent-hover)] disabled:opacity-50 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Book</span>
            </button>
          </div>
        )}

        {memberBooks.length === 0 ? (
          <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] px-6 py-10 text-center">
            <p className="text-sm font-semibold text-[var(--pl-fg)]">
              This collection has no books yet.
            </p>
            <p className="mt-1 text-xs text-[var(--pl-muted)]">
              Use the selector above or add books from the All Books tab.
            </p>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {memberBooks.map((book) => (
              <li
                key={book.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] p-3.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[var(--pl-fg)]">
                    {book.title}
                  </p>
                  <p className="text-xs text-[var(--pl-muted)]">
                    {book.readingProgress.percentage}% read · {book.format.toUpperCase()}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenBook(book)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--pl-accent)] px-2.5 py-1.5 text-xs font-semibold text-[var(--pl-accent-fg)] cursor-pointer"
                  >
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Open</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${book.title} from ${selectedCollection.name}`}
                    onClick={() =>
                      onRemoveBookFromCollection(selectedCollection.id, book.id)
                    }
                    className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] p-1.5 text-[var(--pl-muted)] hover:text-[var(--pl-danger-fg)] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-4 sm:p-5"
      >
        <h3 className="text-sm font-bold text-[var(--pl-fg)]">
          Create a Custom Collection
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="new-collection-name" className="sr-only">
              Collection name
            </label>
            <input
              id="new-collection-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Favourite Books, Weekend Reading"
              className="w-full rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3 py-2 text-xs text-[var(--pl-fg)] placeholder:text-[var(--pl-muted)]"
            />
          </div>
          <div>
            <label htmlFor="new-collection-desc" className="sr-only">
              Optional description
            </label>
            <input
              id="new-collection-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description..."
              className="w-full rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3 py-2 text-xs text-[var(--pl-fg)] placeholder:text-[var(--pl-muted)]"
            />
          </div>
          <button
            type="submit"
            disabled={!name.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--pl-accent)] px-4 py-2 text-xs font-semibold text-[var(--pl-accent-fg)] hover:bg-[var(--pl-accent-hover)] disabled:opacity-50 cursor-pointer"
          >
            <FolderPlus className="h-4 w-4" aria-hidden="true" />
            <span>Create Collection</span>
          </button>
        </div>
      </form>

      {collections.length === 0 ? (
        <div className="rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] px-6 py-10 text-center">
          <p className="text-sm font-semibold text-[var(--pl-fg)]">
            No collections created yet.
          </p>
          <p className="mt-1 text-xs text-[var(--pl-muted)]">
            Group your books into custom shelves like Fiction, AI &amp; Technology,
            or Books to Study.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {collections.map((col) => {
            const validCount = col.bookIds.filter((id) =>
              activeBooks.some((b) => b.id === id)
            ).length;
            const isEditing = editingId === col.id;

            return (
              <article
                key={col.id}
                className="flex flex-col justify-between rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-4"
              >
                {isEditing ? (
                  <form
                    onSubmit={(e) => handleRenameSubmit(e, col.id)}
                    className="space-y-2.5"
                  >
                    <input
                      type="text"
                      aria-label="Edit collection name"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-2.5 py-1.5 text-xs text-[var(--pl-fg)]"
                    />
                    <input
                      type="text"
                      aria-label="Edit collection description"
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      placeholder="Optional description"
                      className="w-full rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-2.5 py-1.5 text-xs text-[var(--pl-fg)]"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        className="rounded-lg bg-[var(--pl-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--pl-accent-fg)] cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-[var(--pl-border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--pl-muted)] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-[var(--pl-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--pl-accent)]">
                          {validCount} {validCount === 1 ? "book" : "books"}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Rename ${col.name}`}
                            onClick={() => startEditing(col)}
                            className="rounded p-1 text-[var(--pl-muted)] hover:bg-[var(--pl-surface-muted)] cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete collection ${col.name}`}
                            onClick={() => onDeleteCollection(col.id)}
                            className="rounded p-1 text-[var(--pl-muted)] hover:bg-[var(--pl-danger-bg)] hover:text-[var(--pl-danger-fg)] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <h4 className="mt-2.5 text-base font-bold text-[var(--pl-fg)]">
                        {col.name}
                      </h4>
                      {col.description && (
                        <p className="mt-1 text-xs text-[var(--pl-muted)]">
                          {col.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 border-t border-[var(--pl-border)] pt-3">
                      <button
                        type="button"
                        onClick={() => setSelectedCollectionId(col.id)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--pl-accent)] px-3 py-2 text-xs font-semibold text-[var(--pl-accent-fg)] hover:bg-[var(--pl-accent-hover)] cursor-pointer"
                      >
                        <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Open Collection</span>
                      </button>
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
