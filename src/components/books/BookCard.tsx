"use client";

import { useState } from "react";
import { Bookmark, BookOpen, Trash2 } from "lucide-react";
import type { BookDocument } from "@/lib/books/types";
import { formatFileSize } from "@/lib/books/validation";
import type { BookMemory } from "@/lib/memory/types";

interface BookCardProps {
  book: BookDocument;
  memory?: BookMemory;
  onOpen: (book: BookDocument) => void;
  onDelete: (bookId: string) => void;
}

export function BookCard({ book, memory, onOpen, onDelete }: BookCardProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const unitLabel = book.format === "pdf" ? "Page" : "Section";
  const unitsLabel = book.format === "pdf" ? "pages" : "sections";
  const hasStarted = book.readingProgress.currentPage > 1;
  const visitedCount = memory ? Object.keys(memory.pageVisits).length : 0;
  const summaryCount = memory ? memory.sectionSummaries.length : 0;
  const lastReadDate = new Date(book.readingProgress.lastReadAt).toLocaleDateString(
    undefined,
    { month: "short", day: "numeric" }
  );

  return (
    <article className="flex flex-col justify-between rounded-xl border border-[#E6E0D4] bg-white p-5 transition-colors hover:border-[#CFC6B4]">
      <div>
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center rounded-md bg-[#F3EFE6] px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-[#2B5B4E]">
            {book.format}
          </span>
          <span className="text-xs text-[#575049]">
            {book.totalPages} {unitsLabel} · {formatFileSize(book.fileSize)}
          </span>
        </div>

        <h4 className="mt-3 line-clamp-2 text-base font-bold text-[#1E1B18]">
          {book.title}
        </h4>
        <p className="mt-0.5 truncate text-xs text-[#575049]" title={book.originalFileName}>
          {book.originalFileName}
        </p>

        <div className="mt-4">
          <div className="flex items-center justify-between text-xs text-[#575049]">
            <span>
              {unitLabel} {book.readingProgress.currentPage} of {book.totalPages}
            </span>
            <span className="font-semibold text-[#1E1B18]">
              {book.readingProgress.percentage}%
            </span>
          </div>
          <div
            className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#EFEAE0]"
            role="progressbar"
            aria-valuenow={book.readingProgress.percentage}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Reading progress for ${book.title}`}
          >
            <div
              className="h-full rounded-full bg-[#2B5B4E] transition-all"
              style={{ width: `${book.readingProgress.percentage}%` }}
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#575049]">
          <span>Last read {lastReadDate}</span>
          <div className="flex items-center gap-2.5">
            {visitedCount > 0 && (
              <span>{visitedCount} visited</span>
            )}
            {summaryCount > 0 && (
              <span>{summaryCount} {summaryCount === 1 ? "summary" : "summaries"}</span>
            )}
            {book.bookmarks.length > 0 && (
              <span className="inline-flex items-center gap-1">
                <Bookmark className="h-3.5 w-3.5 text-[#2B5B4E]" aria-hidden="true" />
                {book.bookmarks.length}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mt-5 border-t border-[#EFEAE0] pt-4">
        {confirmingDelete ? (
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#912018]">
              Remove book?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onDelete(book.id)}
                className="rounded-lg bg-[#B42318] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#912018] cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                className="rounded-lg border border-[#D8D0C1] bg-white px-3 py-1.5 text-xs font-medium text-[#575049] hover:bg-[#F3EFE6] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onOpen(book)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#2B5B4E] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#21473D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{hasStarted ? "Continue Reading" : "Open Book"}</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              aria-label={`Remove ${book.title}`}
              className="inline-flex items-center justify-center rounded-lg border border-[#D8D0C1] bg-white p-2 text-[#575049] transition-colors hover:border-[#F2B8B5] hover:bg-[#FEF3F2] hover:text-[#B42318] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] cursor-pointer"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
