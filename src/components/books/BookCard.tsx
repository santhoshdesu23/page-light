"use client";

import { useState } from "react";
import {
  Archive,
  ArchiveRestore,
  Bookmark,
  BookOpen,
  FolderPlus,
  Trash2,
} from "lucide-react";
import type { BookCollection, BookDocument } from "@/lib/books/types";
import { formatFileSize } from "@/lib/books/validation";
import type { BookMemory } from "@/lib/memory/types";

interface BookCardProps {
  book: BookDocument;
  memory?: BookMemory;
  collections?: BookCollection[];
  isArchivedView?: boolean;
  onOpen: (book: BookDocument) => void;
  onArchive?: (bookId: string) => void;
  onRestore?: (bookId: string) => void;
  onToggleCollection?: (collectionId: string, bookId: string) => void;
  onDelete: (bookId: string) => void;
}

export function BookCard({
  book,
  memory,
  collections = [],
  isArchivedView = false,
  onOpen,
  onArchive,
  onRestore,
  onToggleCollection,
  onDelete,
}: BookCardProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [showCollectionPicker, setShowCollectionPicker] = useState(false);

  const unitLabel = book.format === "pdf" ? "Page" : "Section";
  const unitsLabel = book.format === "pdf" ? "pages" : "sections";
  const hasStarted = book.readingProgress.currentPage > 1;
  const visitedCount = memory ? Object.keys(memory.pageVisits).length : 0;
  const summaryCount = memory ? memory.sectionSummaries.length : 0;
  const lastReadDate = new Date(book.readingProgress.lastReadAt).toLocaleDateString(
    undefined,
    { month: "short", day: "numeric" }
  );

  const memberCollections = collections.filter((c) =>
    c.bookIds.includes(book.id)
  );

  return (
    <article className="flex flex-col justify-between rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-5 transition-colors hover:border-[var(--pl-border-strong)]">
      <div>
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center rounded-md bg-[var(--pl-accent-soft)] px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-[var(--pl-accent)]">
            {book.format}
          </span>
          <span className="text-xs text-[var(--pl-muted)]">
            {book.totalPages} {unitsLabel} · {formatFileSize(book.fileSize)}
          </span>
        </div>

        <h4 className="mt-3 line-clamp-2 text-base font-bold text-[var(--pl-fg)]">
          {book.title}
        </h4>
        <p
          className="mt-0.5 truncate text-xs text-[var(--pl-muted)]"
          title={book.originalFileName}
        >
          {book.originalFileName}
        </p>

        <div className="mt-4">
          <div className="flex items-center justify-between text-xs text-[var(--pl-muted)]">
            <span>
              {unitLabel} {book.readingProgress.currentPage} of {book.totalPages}
            </span>
            <span className="font-semibold text-[var(--pl-fg)]">
              {book.readingProgress.percentage}%
            </span>
          </div>
          <div
            className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--pl-surface-muted)]"
            role="progressbar"
            aria-valuenow={book.readingProgress.percentage}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Reading progress for ${book.title}`}
          >
            <div
              className="h-full rounded-full bg-[var(--pl-accent)] transition-all"
              style={{ width: `${book.readingProgress.percentage}%` }}
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--pl-muted)]">
          <span>Last read {lastReadDate}</span>
          <div className="flex items-center gap-2.5">
            {visitedCount > 0 && <span>{visitedCount} visited</span>}
            {summaryCount > 0 && (
              <span>
                {summaryCount} {summaryCount === 1 ? "summary" : "summaries"}
              </span>
            )}
            {book.bookmarks.length > 0 && (
              <span className="inline-flex items-center gap-1">
                <Bookmark
                  className="h-3.5 w-3.5 text-[var(--pl-accent)]"
                  aria-hidden="true"
                />
                {book.bookmarks.length}
              </span>
            )}
          </div>
        </div>

        {memberCollections.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1">
            {memberCollections.map((c) => (
              <span
                key={c.id}
                className="rounded-full bg-[var(--pl-surface-muted)] px-2 py-0.5 text-[10px] font-medium text-[var(--pl-muted)]"
              >
                {c.name}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="mt-5 border-t border-[var(--pl-border)] pt-4">
        {confirmingDelete ? (
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--pl-danger-fg)]">
              {isArchivedView ? "Delete permanently?" : "Remove book?"}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onDelete(book.id)}
                className="rounded-lg bg-[var(--pl-danger-fg)] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3 py-1.5 text-xs font-medium text-[var(--pl-muted)] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : isArchivedView ? (
          <div className="flex items-center justify-between gap-2">
            {onRestore && (
              <button
                type="button"
                onClick={() => onRestore(book.id)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--pl-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--pl-accent-fg)] hover:bg-[var(--pl-accent-hover)] cursor-pointer"
              >
                <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Restore</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              aria-label={`Delete permanently ${book.title}`}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3 py-2 text-xs font-semibold text-[var(--pl-danger-fg)] hover:bg-[var(--pl-danger-bg)] cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Delete</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={() => onOpen(book)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--pl-accent)] px-3 py-2 text-xs font-semibold text-[var(--pl-accent-fg)] transition-colors hover:bg-[var(--pl-accent-hover)] cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{hasStarted ? "Continue Reading" : "Open Book"}</span>
              </button>

              {collections.length > 0 && onToggleCollection && (
                <button
                  type="button"
                  aria-label={`Manage collections for ${book.title}`}
                  onClick={() => setShowCollectionPicker((prev) => !prev)}
                  className="inline-flex items-center justify-center rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] p-2 text-[var(--pl-muted)] hover:bg-[var(--pl-surface-muted)] cursor-pointer"
                >
                  <FolderPlus className="h-4 w-4" aria-hidden="true" />
                </button>
              )}

              {onArchive && (
                <button
                  type="button"
                  aria-label={`Archive ${book.title}`}
                  onClick={() => onArchive(book.id)}
                  className="inline-flex items-center justify-center rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] p-2 text-[var(--pl-muted)] hover:bg-[var(--pl-surface-muted)] cursor-pointer"
                >
                  <Archive className="h-4 w-4" aria-hidden="true" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                aria-label={`Remove ${book.title}`}
                className="inline-flex items-center justify-center rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] p-2 text-[var(--pl-muted)] hover:border-[var(--pl-danger-border)] hover:bg-[var(--pl-danger-bg)] hover:text-[var(--pl-danger-fg)] cursor-pointer"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {showCollectionPicker && onToggleCollection && (
              <div className="rounded-lg border border-[var(--pl-border)] bg-[var(--pl-bg)] p-2.5 text-xs">
                <p className="mb-1.5 font-semibold text-[var(--pl-fg)]">
                  Collections
                </p>
                <div className="space-y-1">
                  {collections.map((col) => {
                    const checked = col.bookIds.includes(book.id);
                    return (
                      <label
                        key={col.id}
                        className="flex cursor-pointer items-center gap-2 text-[var(--pl-fg)]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onToggleCollection(col.id, book.id)}
                        />
                        <span>{col.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
