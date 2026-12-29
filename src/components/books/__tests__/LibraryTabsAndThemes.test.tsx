import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BookLibrary } from "@/components/books/BookLibrary";
import { ReadingSettings } from "@/components/books/ReadingSettings";
import { DEFAULT_PREFERENCES, loadPreferences, savePreferences } from "@/lib/books/preferences";
import { createInitialProgress } from "@/lib/books/progress";
import type { BookCollection, BookDocument, WishlistItem } from "@/lib/books/types";

function makeBook(id: string, archived = false): BookDocument {
  const now = "2026-12-29T10:00:00.000Z";
  return {
    id,
    title: `Book ${id}`,
    originalFileName: `${id}.txt`,
    format: "txt",
    fileSize: 800,
    importedAt: now,
    updatedAt: now,
    totalPages: 4,
    pages: [{ pageNumber: 1, content: "Page 1" }],
    readingProgress: createInitialProgress(4, now),
    bookmarks: [],
    archived,
  };
}

describe("Day Sepia and Sepia Night theme settings", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("displays Day Sepia and Sepia Night labels and persists preferences", () => {
    const onChange = vi.fn((next) => savePreferences(next));

    render(
      <ReadingSettings preferences={DEFAULT_PREFERENCES} onChange={onChange} />
    );

    const daySepiaBtn = screen.getByRole("button", { name: /day sepia/i });
    const sepiaNightBtn = screen.getByRole("button", { name: /sepia night/i });
    expect(daySepiaBtn).toBeInTheDocument();
    expect(sepiaNightBtn).toBeInTheDocument();

    fireEvent.click(daySepiaBtn);
    expect(loadPreferences().theme).toBe("sepia");

    fireEvent.click(sepiaNightBtn);
    expect(loadPreferences().theme).toBe("dark");
  });
});

describe("BookLibrary tabs: All Books, Collections, Wishlist, Archived", () => {
  it("renders counts, supports archiving/restoring, collections, and wishlist", () => {
    const activeBook = makeBook("active-1", false);
    const archivedBook = makeBook("arch-1", true);
    const collections: BookCollection[] = [
      {
        id: "col-1",
        name: "Favourite Books",
        bookIds: ["active-1"],
        createdAt: "2026-12-29T10:00:00.000Z",
        updatedAt: "2026-12-29T10:00:00.000Z",
      },
    ];
    const wishlist: WishlistItem[] = [
      {
        id: "wish-1",
        title: "The Rooftop Mesh",
        storyId: "the-village-mesh-network",
        createdAt: "2026-12-29T10:00:00.000Z",
        status: "Want to Read",
      },
    ];

    const onArchive = vi.fn();
    const onRestore = vi.fn();
    const onMoveStory = vi.fn();

    render(
      <BookLibrary
        books={[activeBook, archivedBook]}
        collections={collections}
        wishlist={wishlist}
        isLoading={false}
        storageError={null}
        onBookImported={vi.fn()}
        onOpenBook={vi.fn()}
        onArchiveBook={onArchive}
        onRestoreBook={onRestore}
        onDeleteBook={vi.fn()}
        onCreateCollection={vi.fn()}
        onRenameCollection={vi.fn()}
        onDeleteCollection={vi.fn()}
        onAddBookToCollection={vi.fn()}
        onRemoveBookFromCollection={vi.fn()}
        onToggleBookCollection={vi.fn()}
        onAddManualWishlist={vi.fn(() => ({ duplicate: false }))}
        onUpdateWishlistStatus={vi.fn()}
        onRemoveWishlistItem={vi.fn()}
        onMoveWishlistStoryToLibrary={onMoveStory}
      />
    );

    expect(screen.getByRole("tab", { name: /all books \(1\)/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /collections \(1\)/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /wishlist \(1\)/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /archived \(1\)/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /archive book active-1/i }));
    expect(onArchive).toHaveBeenCalledWith("active-1");

    fireEvent.click(screen.getByRole("tab", { name: /archived \(1\)/i }));
    expect(screen.getByText("Book arch-1")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /restore/i }));
    expect(onRestore).toHaveBeenCalledWith("arch-1");

    fireEvent.click(screen.getByRole("tab", { name: /collections \(1\)/i }));
    expect(screen.getByText("Favourite Books")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /wishlist \(1\)/i }));
    expect(screen.getByText("The Rooftop Mesh")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /move to my books/i }));
    expect(onMoveStory).toHaveBeenCalledWith(wishlist[0]);
  });
});
