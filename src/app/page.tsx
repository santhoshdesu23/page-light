"use client";

import { useEffect, useRef, useState } from "react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { BookLibrary } from "@/components/books/BookLibrary";
import { BookReader } from "@/components/books/BookReader";
import { LandingHero } from "@/components/reading/LandingHero";
import { ReadingAssistant } from "@/components/reading/ReadingAssistant";
import { addBookmarkToBook, removeBookmarkFromBook } from "@/lib/books/bookmarks";
import {
  DEFAULT_PREFERENCES,
  loadPreferences,
  savePreferences,
} from "@/lib/books/preferences";
import { updateBookProgress } from "@/lib/books/progress";
import {
  BookStorageError,
  deleteBook,
  listBooks,
  saveBook,
} from "@/lib/books/storage";
import type { BookDocument, ReadingPreferences } from "@/lib/books/types";

export default function HomePage() {
  const passageInputRef = useRef<HTMLTextAreaElement | null>(null);
  const [books, setBooks] = useState<BookDocument[]>([]);
  const [isLibraryLoading, setIsLibraryLoading] = useState(true);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [activeBookId, setActiveBookId] = useState<string | null>(null);
  const [preferences, setPreferences] =
    useState<ReadingPreferences>(DEFAULT_PREFERENCES);
  const [assistantPassage, setAssistantPassage] = useState<string>("");
  const [assistantPassageVersion, setAssistantPassageVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function hydrateLibrary() {
      const savedPrefs = loadPreferences();
      try {
        const storedBooks = await listBooks();
        if (!cancelled) {
          setPreferences(savedPrefs);
          setBooks(storedBooks);
          setStorageError(null);
        }
      } catch (error) {
        if (!cancelled) {
          setPreferences(savedPrefs);
          setStorageError(
            error instanceof BookStorageError
              ? error.message
              : "Could not load your saved books from browser storage."
          );
        }
      } finally {
        if (!cancelled) {
          setIsLibraryLoading(false);
        }
      }
    }

    void hydrateLibrary();
    return () => {
      cancelled = true;
    };
  }, []);

  const activeBook = books.find((b) => b.id === activeBookId) ?? null;

  function focusMyBooks() {
    setActiveBookId(null);
    const section = document.getElementById("my-books");
    section?.scrollIntoView({ behavior: "smooth" });
  }

  function focusReadingAssistant() {
    const section = document.getElementById("reading-assistant");
    section?.scrollIntoView({ behavior: "smooth" });
    window.setTimeout(() => {
      passageInputRef.current?.focus();
    }, 250);
  }

  function handleBookImported(newBook: BookDocument) {
    setBooks((prev) => [newBook, ...prev.filter((b) => b.id !== newBook.id)]);
  }

  function handleOpenBook(book: BookDocument) {
    setActiveBookId(book.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function persistUpdatedBook(updated: BookDocument) {
    setBooks((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
    try {
      await saveBook(updated);
      setStorageError(null);
    } catch (error) {
      setStorageError(
        error instanceof BookStorageError
          ? error.message
          : "Failed to save your reading progress."
      );
    }
  }

  function handlePageChange(nextPage: number) {
    if (!activeBook) return;
    const updated = updateBookProgress(activeBook, nextPage);
    void persistUpdatedBook(updated);
  }

  function handleToggleBookmark(pageNumber: number) {
    if (!activeBook) return;
    const existing = activeBook.bookmarks.find(
      (b) => b.pageNumber === pageNumber
    );
    const updated = existing
      ? removeBookmarkFromBook(activeBook, existing.id)
      : addBookmarkToBook(activeBook, pageNumber).book;
    void persistUpdatedBook(updated);
  }

  function handleRemoveBookmark(bookmarkId: string) {
    if (!activeBook) return;
    const updated = removeBookmarkFromBook(activeBook, bookmarkId);
    void persistUpdatedBook(updated);
  }

  async function handleDeleteBook(bookId: string) {
    if (activeBookId === bookId) {
      setActiveBookId(null);
    }
    setBooks((prev) => prev.filter((item) => item.id !== bookId));
    try {
      await deleteBook(bookId);
      setStorageError(null);
    } catch (error) {
      setStorageError(
        error instanceof BookStorageError
          ? error.message
          : "Failed to delete book from browser storage."
      );
    }
  }

  function handlePreferencesChange(next: ReadingPreferences) {
    setPreferences(next);
    savePreferences(next);
  }

  function handleAskAIFromReader(selectedPassage: string) {
    setAssistantPassage(selectedPassage);
    setAssistantPassageVersion((prev) => prev + 1);
    const section = document.getElementById("reading-assistant");
    section?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="flex-1">
        {!activeBook && (
          <LandingHero
            onStartReading={focusMyBooks}
            onTryAssistant={focusReadingAssistant}
          />
        )}

        {activeBook ? (
          <div className="pt-6">
            <BookReader
              book={activeBook}
              preferences={preferences}
              onPreferencesChange={handlePreferencesChange}
              onPageChange={handlePageChange}
              onToggleBookmark={handleToggleBookmark}
              onRemoveBookmark={handleRemoveBookmark}
              onAskAI={handleAskAIFromReader}
              onClose={() => setActiveBookId(null)}
            />
          </div>
        ) : (
          <BookLibrary
            books={books}
            isLoading={isLibraryLoading}
            storageError={storageError}
            onBookImported={handleBookImported}
            onOpenBook={handleOpenBook}
            onDeleteBook={(id) => void handleDeleteBook(id)}
          />
        )}

        <ReadingAssistant
          key={assistantPassageVersion}
          passageInputRef={passageInputRef}
          initialPassage={assistantPassage}
          autoFocusQuestion={assistantPassageVersion > 0}
        />
      </main>

      <footer className="border-t border-[#E6E0D4] bg-[#FAF8F4] py-6">
        <div className="mx-auto flex max-w-5xl flex-col gap-1 px-4 text-xs text-[#575049] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>PageLight · Sarvam AI Hackathon · Track 1: Read More Books</p>
          <p>Day 2 · Local Browser Library + Sarvam 105B</p>
        </div>
      </footer>
    </div>
  );
}
