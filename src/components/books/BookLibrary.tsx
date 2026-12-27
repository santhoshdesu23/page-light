"use client";

import { BookMarked, Loader2 } from "lucide-react";
import type { BookDocument } from "@/lib/books/types";
import type { BookMemory } from "@/lib/memory/types";
import { BookCard } from "./BookCard";
import { BookUpload } from "./BookUpload";

interface BookLibraryProps {
  books: BookDocument[];
  memories?: Record<string, BookMemory>;
  isLoading: boolean;
  storageError: string | null;
  onBookImported: (book: BookDocument) => void;
  onOpenBook: (book: BookDocument) => void;
  onDeleteBook: (bookId: string) => void;
}

export function BookLibrary({
  books,
  memories,
  isLoading,
  storageError,
  onBookImported,
  onOpenBook,
  onDeleteBook,
}: BookLibraryProps) {
  return (
    <section
      id="my-books"
      aria-labelledby="my-books-heading"
      className="mx-auto w-full max-w-5xl px-4 pb-10 sm:px-6"
    >
      <div className="space-y-6">
        <BookUpload onBookImported={onBookImported} onOpenBook={onOpenBook} />

        <div>
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2
                id="my-books-heading"
                className="text-2xl font-bold tracking-tight text-[#1E1B18]"
              >
                My Books
              </h2>
              <p className="mt-0.5 text-sm text-[#575049]">
                Your imported books, progress, and bookmarks are saved locally in
                this browser.
              </p>
            </div>
            {books.length > 0 && (
              <span className="text-xs font-medium text-[#575049]">
                {books.length} {books.length === 1 ? "book" : "books"} in library
              </span>
            )}
          </div>

          {storageError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-[#F2B8B5] bg-[#FEF3F2] p-4 text-sm text-[#7A271A]"
            >
              {storageError}
            </div>
          )}

          {isLoading ? (
            <div className="mt-4 flex items-center justify-center rounded-2xl border border-[#E6E0D4] bg-white py-12">
              <Loader2
                className="h-5 w-5 animate-spin text-[#2B5B4E]"
                aria-hidden="true"
              />
              <span className="ml-2.5 text-sm text-[#575049]">
                Loading your books...
              </span>
            </div>
          ) : books.length === 0 ? (
            <div className="mt-4 flex flex-col items-center justify-center rounded-2xl border border-[#E6E0D4] bg-white px-6 py-12 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F3EFE6] text-[#2B5B4E]">
                <BookMarked className="h-6 w-6" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-base font-semibold text-[#1E1B18]">
                Your reading journey starts here.
              </h3>
              <p className="mt-1 max-w-md text-sm text-[#575049]">
                Upload your first book above and let PageLight help you
                understand every page.
              </p>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {books.map((book) => (
                <BookCard
                  key={book.id}
                  book={book}
                  memory={memories?.[book.id]}
                  onOpen={onOpenBook}
                  onDelete={onDeleteBook}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
