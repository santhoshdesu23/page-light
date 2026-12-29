"use client";

import { Bookmark, Trash2 } from "lucide-react";
import type { BookBookmark, BookFormat } from "@/lib/books/types";

interface BookmarkListProps {
  bookmarks: BookBookmark[];
  format: BookFormat;
  currentPage: number;
  onSelectPage: (pageNumber: number) => void;
  onRemoveBookmark: (bookmarkId: string) => void;
}

export function BookmarkList({
  bookmarks,
  format,
  currentPage,
  onSelectPage,
  onRemoveBookmark,
}: BookmarkListProps) {
  const unitLabel = format === "pdf" ? "Page" : "Section";

  return (
    <div
      aria-label="Saved bookmarks"
      className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-4 text-[var(--pl-fg)] shadow-sm"
    >
      <div className="flex items-center justify-between border-b border-[var(--pl-border)] pb-2.5">
        <h3 className="text-sm font-semibold">Bookmarks ({bookmarks.length})</h3>
      </div>

      {bookmarks.length === 0 ? (
        <p className="mt-3 text-xs text-[var(--pl-muted)]">
          No bookmarks saved yet. Use the Bookmark button while reading to save
          your place.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {bookmarks.map((bookmark) => {
            const isCurrent = bookmark.pageNumber === currentPage;
            return (
              <li
                key={bookmark.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--pl-border)] bg-[var(--pl-bg)] px-3 py-2"
              >
                <button
                  type="button"
                  onClick={() => onSelectPage(bookmark.pageNumber)}
                  className="flex flex-1 items-center gap-2 text-left text-xs font-medium text-[var(--pl-fg)] hover:text-[var(--pl-accent)] cursor-pointer"
                >
                  <Bookmark
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isCurrent ? "fill-[#2B5B4E] text-[var(--pl-accent)]" : "text-[var(--pl-muted)]"
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    {unitLabel} {bookmark.pageNumber}
                    {isCurrent ? " (Current)" : ""}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onRemoveBookmark(bookmark.id)}
                  aria-label={`Remove bookmark for ${unitLabel} ${bookmark.pageNumber}`}
                  className="rounded p-1 text-[var(--pl-muted)] hover:bg-[var(--pl-danger-bg)] hover:text-[var(--pl-danger-fg)] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
