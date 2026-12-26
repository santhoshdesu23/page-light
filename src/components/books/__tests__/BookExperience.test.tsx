import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BookLibrary } from "@/components/books/BookLibrary";
import { BookReader } from "@/components/books/BookReader";
import { BookUpload } from "@/components/books/BookUpload";
import { DEFAULT_PREFERENCES } from "@/lib/books/preferences";
import { createInitialProgress } from "@/lib/books/progress";
import * as storage from "@/lib/books/storage";
import type { BookDocument } from "@/lib/books/types";

function makeBook(): BookDocument {
  const now = "2026-12-26T10:00:00.000Z";
  return {
    id: "book-1",
    title: "The Time Machine",
    originalFileName: "time_machine.txt",
    format: "txt",
    fileSize: 2048,
    importedAt: now,
    updatedAt: now,
    totalPages: 2,
    pages: [
      {
        pageNumber: 1,
        content: "First page paragraph one.\n\nSecond paragraph to select.",
      },
      {
        pageNumber: 2,
        content: "Second page final paragraph.",
      },
    ],
    readingProgress: createInitialProgress(2, now),
    bookmarks: [],
  };
}

describe("BookUpload", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("imports a valid TXT file and shows Open in Reader", async () => {
    vi.spyOn(storage, "saveBook").mockResolvedValue(undefined);
    const onBookImported = vi.fn();
    const onOpenBook = vi.fn();

    render(
      <BookUpload onBookImported={onBookImported} onOpenBook={onOpenBook} />
    );

    const input = screen.getByLabelText(/upload a pdf or txt book/i);
    const file = new File(["Hello world.\n\nSecond paragraph."], "story.txt", {
      type: "text/plain",
    });

    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getByText(/story is ready to read/i)).toBeInTheDocument();
    });
    expect(onBookImported).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /open in reader/i }));
    expect(onOpenBook).toHaveBeenCalledTimes(1);
  });

  it("rejects unsupported file types and empty files", async () => {
    render(<BookUpload onBookImported={vi.fn()} onOpenBook={vi.fn()} />);
    const input = screen.getByLabelText(/upload a pdf or txt book/i);

    const badFile = new File(["abc"], "book.docx", {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    fireEvent.change(input, { target: { files: [badFile] } });

    await waitFor(() => {
      expect(screen.getByText(/unsupported file type/i)).toBeInTheDocument();
    });

    const emptyFile = new File([], "empty.txt", { type: "text/plain" });
    fireEvent.change(input, { target: { files: [emptyFile] } });

    await waitFor(() => {
      expect(screen.getByText(/this file is empty/i)).toBeInTheDocument();
    });
  });
});

describe("BookLibrary", () => {
  it("renders empty state when no books exist and delete confirmation when books exist", () => {
    const onDelete = vi.fn();
    const { rerender } = render(
      <BookLibrary
        books={[]}
        isLoading={false}
        storageError={null}
        onBookImported={vi.fn()}
        onOpenBook={vi.fn()}
        onDeleteBook={onDelete}
      />
    );

    expect(
      screen.getByText(/your reading journey starts here/i)
    ).toBeInTheDocument();

    const book = makeBook();
    rerender(
      <BookLibrary
        books={[book]}
        isLoading={false}
        storageError={null}
        onBookImported={vi.fn()}
        onOpenBook={vi.fn()}
        onDeleteBook={onDelete}
      />
    );

    expect(screen.getByText("The Time Machine")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /remove the time machine/i }));
    fireEvent.click(screen.getByRole("button", { name: /confirm/i }));
    expect(onDelete).toHaveBeenCalledWith("book-1");
  });
});

describe("BookReader", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders page content, handles navigation bounds, bookmarks, and settings", () => {
    const book = makeBook();
    const onPageChange = vi.fn();
    const onToggleBookmark = vi.fn();
    const onPreferencesChange = vi.fn();

    render(
      <BookReader
        book={book}
        preferences={DEFAULT_PREFERENCES}
        onPreferencesChange={onPreferencesChange}
        onPageChange={onPageChange}
        onToggleBookmark={onToggleBookmark}
        onRemoveBookmark={vi.fn()}
        onAskAI={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(
      screen.getByRole("heading", { name: "The Time Machine" })
    ).toBeInTheDocument();
    expect(screen.getByText(/first page paragraph one/i)).toBeInTheDocument();

    const prevBtn = screen.getByRole("button", { name: /previous/i });
    const nextBtn = screen.getByRole("button", { name: /next/i });
    expect(prevBtn).toBeDisabled();
    expect(nextBtn).not.toBeDisabled();

    fireEvent.click(nextBtn);
    expect(onPageChange).toHaveBeenCalledWith(2);

    fireEvent.click(screen.getByRole("button", { name: /^bookmark$/i }));
    expect(onToggleBookmark).toHaveBeenCalledWith(1);

    fireEvent.click(screen.getByRole("button", { name: /reading settings/i }));
    fireEvent.click(screen.getByRole("button", { name: /increase font size/i }));
    expect(onPreferencesChange).toHaveBeenCalledWith({
      ...DEFAULT_PREFERENCES,
      fontSize: 20,
    });
  });

  it("captures selected text inside reader and passes it to onAskAI, rejecting empty selection", () => {
    const book = makeBook();
    const onAskAI = vi.fn();

    render(
      <BookReader
        book={book}
        preferences={DEFAULT_PREFERENCES}
        onPreferencesChange={vi.fn()}
        onPageChange={vi.fn()}
        onToggleBookmark={vi.fn()}
        onRemoveBookmark={vi.fn()}
        onAskAI={onAskAI}
        onClose={vi.fn()}
      />
    );

    // Empty selection notice
    fireEvent.click(screen.getByRole("button", { name: /ask pagelight ai/i }));
    expect(
      screen.getByText(/select a paragraph or sentence inside the book page first/i)
    ).toBeInTheDocument();
    expect(onAskAI).not.toHaveBeenCalled();

    // Valid selection inside reader content
    const paragraph = screen.getByText(/second paragraph to select/i);
    const range = document.createRange();
    range.selectNodeContents(paragraph);

    vi.spyOn(window, "getSelection").mockReturnValue({
      rangeCount: 1,
      getRangeAt: () => range,
      toString: () => "  Second paragraph to select.  ",
    } as unknown as Selection);

    fireEvent.mouseUp(paragraph);
    fireEvent.click(screen.getByRole("button", { name: /ask pagelight ai/i }));

    expect(onAskAI).toHaveBeenCalledWith("Second paragraph to select.");
  });
});
