"use client";

import { useEffect, useRef, useState } from "react";
import { I18nProvider } from "@/components/i18n/I18nProvider";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { BookLibrary } from "@/components/books/BookLibrary";
import { BookReader } from "@/components/books/BookReader";
import { BookCatalogSearch } from "@/components/catalog/BookCatalogSearch";
import { ExploreStories } from "@/components/discovery/ExploreStories";
import { ProfileDrawer } from "@/components/profile/ProfileDrawer";
import { LandingHero } from "@/components/reading/LandingHero";
import { ReadingAssistant } from "@/components/reading/ReadingAssistant";
import { ReadingJourneyDashboard } from "@/components/reading-journey/ReadingJourneyDashboard";
import { addBookmarkToBook, removeBookmarkFromBook } from "@/lib/books/bookmarks";
import {
  DEFAULT_LANGUAGE_PREFERENCES,
  loadLanguagePreferences,
  saveLanguagePreferences,
} from "@/lib/books/language-preferences";
import {
  addBookToCollectionRecord,
  archiveBookRecord,
  createCollectionRecord,
  createWishlistItemRecord,
  removeBookFromCollectionRecord,
  renameCollectionRecord,
  restoreBookRecord,
  updateWishlistItemStatus,
} from "@/lib/books/library-management";
import {
  DEFAULT_PREFERENCES,
  loadPreferences,
  savePreferences,
} from "@/lib/books/preferences";
import { updateBookProgress } from "@/lib/books/progress";
import {
  BookStorageError,
  deleteBook,
  deleteCollection,
  deleteWishlistItem,
  listBookMemories,
  listBooks,
  listCollections,
  listWishlistItems,
  saveBook,
  saveBookMemory,
  saveCollection,
  saveWishlistItem,
} from "@/lib/books/storage";
import { getLanguageDirection } from "@/lib/i18n/language-capabilities";
import type { LanguagePreferences } from "@/lib/i18n/types";
import {
  DEFAULT_GUEST_PROFILE,
  loadGuestProfile,
  saveGuestProfile,
} from "@/lib/profile/storage";
import type { GuestProfile } from "@/lib/profile/types";
import type {
  BookCollection,
  BookDocument,
  ReadingPreferences,
  WishlistItem,
  WishlistStatus,
} from "@/lib/books/types";
import { CURATED_STORIES } from "@/lib/discovery/stories";
import {
  convertStoryToBook,
  findExistingStoryBook,
} from "@/lib/discovery/story-to-book";
import type { StoryItem } from "@/lib/discovery/types";
import {
  createEmptyMemory,
  recordPageVisit,
  togglePageMarkedAsRead,
} from "@/lib/memory/history";
import type { BookMemory } from "@/lib/memory/types";
import {
  listCoachSessions,
  listSavedVocabulary,
} from "@/lib/reading-coach/storage";
import type {
  ReadingCoachSession,
  SavedVocabulary,
} from "@/lib/reading-coach/types";
import {
  getReadingGoal,
  listAllReadingActivity,
  saveDailyActivity,
  saveReadingGoal,
} from "@/lib/reading-journey/storage";
import {
  DEFAULT_READING_GOAL,
  getLocalDateKey,
  recordActiveReadingTick,
  recordDailyPageActivity,
} from "@/lib/reading-journey/tracker";
import type {
  ReadingActivity,
  ReadingGoal,
} from "@/lib/reading-journey/types";

export default function HomePage() {
  const passageInputRef = useRef<HTMLTextAreaElement | null>(null);
  const [books, setBooks] = useState<BookDocument[]>([]);
  const [memories, setMemories] = useState<Record<string, BookMemory>>({});
  const [collections, setCollections] = useState<BookCollection[]>([]);
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [isLibraryLoading, setIsLibraryLoading] = useState(true);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [activeBookId, setActiveBookId] = useState<string | null>(null);
  const [preferences, setPreferences] =
    useState<ReadingPreferences>(DEFAULT_PREFERENCES);
  const [languagePreferences, setLanguagePreferences] =
    useState<LanguagePreferences>(DEFAULT_LANGUAGE_PREFERENCES);
  const [readingGoal, setReadingGoal] =
    useState<ReadingGoal>(DEFAULT_READING_GOAL);
  const [activities, setActivities] = useState<ReadingActivity[]>([]);
  const [savedVocab, setSavedVocab] = useState<SavedVocabulary[]>([]);
  const [coachSessions, setCoachSessions] = useState<ReadingCoachSession[]>(
    []
  );
  const [guestProfile, setGuestProfile] = useState<GuestProfile>(
    DEFAULT_GUEST_PROFILE
  );
  const [profileOpen, setProfileOpen] = useState(false);
  const [assistantPassage, setAssistantPassage] = useState<string>("");
  const [assistantPassageVersion, setAssistantPassageVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function hydrateLibrary() {
      const savedPrefs = loadPreferences();
      const savedLangPrefs = loadLanguagePreferences();
      const savedProfile = loadGuestProfile();
      if (typeof document !== "undefined") {
        document.documentElement.setAttribute("data-theme", savedPrefs.theme);
        document.documentElement.setAttribute("lang", savedLangPrefs.appLanguage);
        document.documentElement.setAttribute(
          "dir",
          getLanguageDirection(savedLangPrefs.appLanguage)
        );
      }

      try {
        const [
          storedBooks,
          storedMemories,
          storedCollections,
          storedWishlist,
          storedGoal,
          storedActivity,
          storedVocab,
          storedCoach,
        ] = await Promise.all([
          listBooks(),
          listBookMemories(),
          listCollections(),
          listWishlistItems(),
          getReadingGoal(),
          listAllReadingActivity(),
          listSavedVocabulary(),
          listCoachSessions(),
        ]);
        if (!cancelled) {
          setPreferences(savedPrefs);
          setLanguagePreferences(savedLangPrefs);
          setGuestProfile(savedProfile);
          setBooks(storedBooks);
          setMemories(storedMemories);
          setCollections(storedCollections);
          setWishlist(storedWishlist);
          setReadingGoal(storedGoal);
          setActivities(storedActivity);
          setSavedVocab(storedVocab);
          setCoachSessions(storedCoach);
          setStorageError(null);
        }
      } catch (error) {
        if (!cancelled) {
          setPreferences(savedPrefs);
          setLanguagePreferences(savedLangPrefs);
          setGuestProfile(savedProfile);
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

  function handleLanguagePreferencesChange(next: LanguagePreferences) {
    setLanguagePreferences(next);
    saveLanguagePreferences(next);
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("lang", next.appLanguage);
      document.documentElement.setAttribute(
        "dir",
        getLanguageDirection(next.appLanguage)
      );
    }
  }

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-theme", preferences.theme);
    }
  }, [preferences.theme]);

  const activeBook = books.find((b) => b.id === activeBookId) ?? null;
  const activeMemory = activeBook
    ? memories[activeBook.id] ?? createEmptyMemory(activeBook.id)
    : undefined;

  async function persistMemory(nextMemory: BookMemory) {
    setMemories((prev) => ({
      ...prev,
      [nextMemory.bookId]: nextMemory,
    }));
    try {
      await saveBookMemory(nextMemory);
    } catch (error) {
      setStorageError(
        error instanceof BookStorageError
          ? error.message
          : "Failed to save reading memory."
      );
    }
  }

  function handleBookImported(newBook: BookDocument) {
    setBooks((prev) => [newBook, ...prev.filter((b) => b.id !== newBook.id)]);
    const initialMemory = createEmptyMemory(newBook.id, newBook.importedAt);
    void persistMemory(initialMemory);
  }

  function trackDailyPage(bookId: string, pageNumber: number) {
    const todayKey = getLocalDateKey();
    const existing = activities.find((a) => a.date === todayKey) ?? null;
    const updated = recordDailyPageActivity(
      existing,
      bookId,
      pageNumber,
      readingGoal
    );
    setActivities((prev) => [
      updated,
      ...prev.filter((a) => a.date !== todayKey),
    ]);
    void saveDailyActivity(updated);
  }

  function handleActiveReadingTick(elapsedSeconds: number) {
    const todayKey = getLocalDateKey();
    const existing = activities.find((a) => a.date === todayKey) ?? null;
    const updated = recordActiveReadingTick(
      existing,
      elapsedSeconds,
      readingGoal
    );
    setActivities((prev) => [
      updated,
      ...prev.filter((a) => a.date !== todayKey),
    ]);
    void saveDailyActivity(updated);
  }

  function handleSaveGoal(nextGoal: ReadingGoal) {
    setReadingGoal(nextGoal);
    void saveReadingGoal(nextGoal);
  }

  function handleOpenBook(book: BookDocument) {
    setActiveBookId(book.id);
    const currentMem = memories[book.id] ?? createEmptyMemory(book.id);
    const visited = recordPageVisit(
      currentMem,
      book.readingProgress.currentPage
    );
    void persistMemory(visited);
    trackDailyPage(book.id, book.readingProgress.currentPage);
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

  function handleArchiveBook(bookId: string) {
    const target = books.find((b) => b.id === bookId);
    if (!target) return;
    if (activeBookId === bookId) {
      setActiveBookId(null);
    }
    void persistUpdatedBook(archiveBookRecord(target));
  }

  function handleRestoreBook(bookId: string) {
    const target = books.find((b) => b.id === bookId);
    if (!target) return;
    void persistUpdatedBook(restoreBookRecord(target));
  }

  function handlePageChange(nextPage: number) {
    if (!activeBook) return;
    const updated = updateBookProgress(activeBook, nextPage);
    void persistUpdatedBook(updated);

    const currentMem =
      memories[activeBook.id] ?? createEmptyMemory(activeBook.id);
    const visited = recordPageVisit(
      currentMem,
      updated.readingProgress.currentPage
    );
    void persistMemory(visited);
    trackDailyPage(activeBook.id, updated.readingProgress.currentPage);
  }

  function handleToggleMarkAsRead(pageNumber: number) {
    if (!activeBook) return;
    const currentMem =
      memories[activeBook.id] ?? createEmptyMemory(activeBook.id);
    const updatedMem = togglePageMarkedAsRead(currentMem, pageNumber);
    void persistMemory(updatedMem);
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
    setMemories((prev) => {
      const next = { ...prev };
      delete next[bookId];
      return next;
    });
    setCollections((prev) =>
      prev.map((col) => removeBookFromCollectionRecord(col, bookId))
    );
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

  // --- Collections ---
  function handleCreateCollection(name: string, description?: string) {
    const col = createCollectionRecord(name, description);
    setCollections((prev) => [col, ...prev]);
    void saveCollection(col);
  }

  function handleRenameCollection(
    collectionId: string,
    name: string,
    description?: string
  ) {
    const target = collections.find((c) => c.id === collectionId);
    if (!target) return;
    const updated = renameCollectionRecord(target, name, description);
    setCollections((prev) =>
      prev.map((c) => (c.id === collectionId ? updated : c))
    );
    void saveCollection(updated);
  }

  function handleDeleteCollection(collectionId: string) {
    setCollections((prev) => prev.filter((c) => c.id !== collectionId));
    void deleteCollection(collectionId);
  }

  function handleAddBookToCollection(collectionId: string, bookId: string) {
    const target = collections.find((c) => c.id === collectionId);
    if (!target) return;
    const updated = addBookToCollectionRecord(target, bookId);
    setCollections((prev) =>
      prev.map((c) => (c.id === collectionId ? updated : c))
    );
    void saveCollection(updated);
  }

  function handleRemoveBookFromCollection(collectionId: string, bookId: string) {
    const target = collections.find((c) => c.id === collectionId);
    if (!target) return;
    const updated = removeBookFromCollectionRecord(target, bookId);
    setCollections((prev) =>
      prev.map((c) => (c.id === collectionId ? updated : c))
    );
    void saveCollection(updated);
  }

  function handleToggleBookCollection(collectionId: string, bookId: string) {
    const target = collections.find((c) => c.id === collectionId);
    if (!target) return;
    if (target.bookIds.includes(bookId)) {
      handleRemoveBookFromCollection(collectionId, bookId);
    } else {
      handleAddBookToCollection(collectionId, bookId);
    }
  }

  // --- Wishlist ---
  function handleAddManualWishlist(input: {
    title: string;
    author?: string;
    notes?: string;
  }): { duplicate: boolean } {
    const res = createWishlistItemRecord(input, wishlist);
    if (res.duplicate) {
      return { duplicate: true };
    }
    setWishlist((prev) => [res.item, ...prev]);
    void saveWishlistItem(res.item);
    return { duplicate: false };
  }

  function handleAddStoryToWishlist(story: StoryItem) {
    const res = createWishlistItemRecord(
      {
        title: story.title,
        description: story.description,
        storyId: story.id,
      },
      wishlist
    );
    if (!res.duplicate) {
      setWishlist((prev) => [res.item, ...prev]);
      void saveWishlistItem(res.item);
    }
  }

  function handleUpdateWishlistStatus(itemId: string, status: WishlistStatus) {
    const target = wishlist.find((w) => w.id === itemId);
    if (!target) return;
    const updated = updateWishlistItemStatus(target, status);
    setWishlist((prev) => prev.map((w) => (w.id === itemId ? updated : w)));
    void saveWishlistItem(updated);
  }

  function handleRemoveWishlistItem(itemId: string) {
    setWishlist((prev) => prev.filter((w) => w.id !== itemId));
    void deleteWishlistItem(itemId);
  }

  function handleMoveWishlistStoryToLibrary(item: WishlistItem) {
    if (!item.storyId) return;
    const story = CURATED_STORIES.find((s) => s.id === item.storyId);
    if (!story) return;
    void ensureStoryInLibrary(story);
    handleUpdateWishlistStatus(item.id, "Added to My Books");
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

  async function ensureStoryInLibrary(story: StoryItem): Promise<BookDocument> {
    const existing = findExistingStoryBook(books, story.id);
    if (existing) {
      if (existing.archived) {
        const restored = restoreBookRecord(existing);
        void persistUpdatedBook(restored);
        return restored;
      }
      return existing;
    }

    const newBook = convertStoryToBook(story);
    const initialMemory = createEmptyMemory(newBook.id, newBook.importedAt);

    setBooks((prev) => [newBook, ...prev.filter((b) => b.id !== newBook.id)]);
    setMemories((prev) => ({
      ...prev,
      [newBook.id]: initialMemory,
    }));

    const matchingWish = wishlist.find((w) => w.storyId === story.id);
    if (matchingWish && matchingWish.status === "Want to Read") {
      handleUpdateWishlistStatus(matchingWish.id, "Added to My Books");
    }

    try {
      await Promise.all([saveBook(newBook), saveBookMemory(initialMemory)]);
      setStorageError(null);
    } catch (error) {
      setStorageError(
        error instanceof BookStorageError
          ? error.message
          : "Failed to save story to browser storage."
      );
    }

    return newBook;
  }

  async function handleReadStory(story: StoryItem) {
    const book = await ensureStoryInLibrary(story);
    handleOpenBook(book);
  }

  const wishlistStoryIds = wishlist
    .map((w) => w.storyId)
    .filter((id): id is string => Boolean(id));

  return (
    <I18nProvider
      languagePreferences={languagePreferences}
      onChangeLanguagePreferences={handleLanguagePreferencesChange}
    >
      <div
        dir={getLanguageDirection(languagePreferences.appLanguage)}
        className="flex min-h-screen flex-col"
      >
        <SiteHeader
          theme={preferences.theme}
          onThemeChange={(theme) =>
            handlePreferencesChange({ ...preferences, theme })
          }
          profileInitials={guestProfile.initials}
          onOpenProfile={() => setProfileOpen(true)}
        />

        <ProfileDrawer
          open={profileOpen}
          onClose={() => setProfileOpen(false)}
          profile={guestProfile}
          onUpdateProfile={(next) => {
            setGuestProfile(next);
            saveGuestProfile(next);
          }}
          theme={preferences.theme}
          onThemeChange={(theme) =>
            handlePreferencesChange({ ...preferences, theme })
          }
          books={books}
          wishlist={wishlist}
          activities={activities}
          goal={readingGoal}
        />

        <main className="flex-1">
          {!activeBook && <LandingHero />}

        {activeBook ? (
          <div className="pt-6">
            <BookReader
              book={activeBook}
              memory={activeMemory}
              preferences={preferences}
              onPreferencesChange={handlePreferencesChange}
              onPageChange={handlePageChange}
              onToggleBookmark={handleToggleBookmark}
              onRemoveBookmark={handleRemoveBookmark}
              onToggleMarkAsRead={handleToggleMarkAsRead}
              onUpdateMemory={(next) => void persistMemory(next)}
              onActiveReadingTick={handleActiveReadingTick}
              onAskAI={handleAskAIFromReader}
              onClose={() => setActiveBookId(null)}
            />
          </div>
        ) : (
          <>
            <BookLibrary
              books={books}
              memories={memories}
              collections={collections}
              wishlist={wishlist}
              isLoading={isLibraryLoading}
              storageError={storageError}
              onBookImported={handleBookImported}
              onOpenBook={handleOpenBook}
              onArchiveBook={handleArchiveBook}
              onRestoreBook={handleRestoreBook}
              onDeleteBook={(id) => void handleDeleteBook(id)}
              onCreateCollection={handleCreateCollection}
              onRenameCollection={handleRenameCollection}
              onDeleteCollection={handleDeleteCollection}
              onAddBookToCollection={handleAddBookToCollection}
              onRemoveBookFromCollection={handleRemoveBookFromCollection}
              onToggleBookCollection={handleToggleBookCollection}
              onAddManualWishlist={handleAddManualWishlist}
              onUpdateWishlistStatus={handleUpdateWishlistStatus}
              onRemoveWishlistItem={handleRemoveWishlistItem}
              onMoveWishlistStoryToLibrary={handleMoveWishlistStoryToLibrary}
            />
            <ReadingJourneyDashboard
              books={books}
              activities={activities}
              goal={readingGoal}
              vocab={savedVocab}
              coachSessions={coachSessions}
              onSaveGoal={handleSaveGoal}
            />
            <BookCatalogSearch
              onImportBook={handleBookImported}
              onOpenBook={handleOpenBook}
              onAddToWishlist={(item) =>
                handleAddManualWishlist({
                  title: item.title,
                  author: item.authors[0],
                  notes: `${item.sourceLabel} · ${item.sourceUrl}`,
                })
              }
            />
            <ExploreStories
              books={books}
              wishlistStoryIds={wishlistStoryIds}
              onAddStoryToLibrary={(story) => void ensureStoryInLibrary(story)}
              onAddStoryToWishlist={handleAddStoryToWishlist}
              onReadStory={(story) => void handleReadStory(story)}
            />
          </>
        )}

        <ReadingAssistant
          key={assistantPassageVersion}
          passageInputRef={passageInputRef}
          initialPassage={assistantPassage}
          autoFocusQuestion={assistantPassageVersion > 0}
          books={books}
          onOpenAddBook={() => {
            setActiveBookId(null);
            document
              .getElementById("my-books")
              ?.scrollIntoView({ behavior: "smooth" });
          }}
        />
      </main>

      <footer className="border-t border-[var(--pl-border)] bg-[var(--pl-bg)] py-6">
        <div className="mx-auto flex max-w-5xl flex-col gap-1 px-4 text-xs text-[var(--pl-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>PageLight · Sarvam AI Hackathon · Track 1: Read More Books</p>
          <p>Every Page, A New Possibility.</p>
        </div>
      </footer>
      </div>
    </I18nProvider>
  );
}
