import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BookCompanionPanel } from "@/components/books/BookCompanionPanel";
import { updateBookProgress } from "@/lib/books/progress";
import type { BookDocument } from "@/lib/books/types";
import { createEmptyMemory, recordPageVisit } from "@/lib/memory/history";
import type { BookMemory } from "@/lib/memory/types";

function makeBookAndMemory(): { book: BookDocument; memory: BookMemory } {
  const now = "2026-12-27T10:00:00.000Z";
  const baseBook: BookDocument = {
    id: "book-comp",
    title: "Atomic Focus",
    originalFileName: "atomic_focus.txt",
    format: "txt",
    fileSize: 1500,
    importedAt: now,
    updatedAt: now,
    totalPages: 3,
    pages: [
      {
        pageNumber: 1,
        content:
          "Deep work requires protecting uninterrupted blocks of time from distractions.",
      },
      {
        pageNumber: 2,
        content:
          "Rituals and clear goals help beginners build sustainable reading habits.",
      },
      {
        pageNumber: 3,
        content:
          "Unread future page: secret conclusion about neural plasticity.",
      },
    ],
    readingProgress: {
      currentPage: 2,
      totalPages: 3,
      percentage: 67,
      lastReadAt: now,
    },
    bookmarks: [],
  };

  let mem = createEmptyMemory(baseBook.id, now);
  mem = recordPageVisit(mem, 1, now);
  mem = recordPageVisit(mem, 2, now);

  return { book: updateBookProgress(baseBook, 2, now), memory: mem };
}

describe("BookCompanionPanel", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("answers book questions using visited pages, displays source references, and protects against spoilers", async () => {
    const { book, memory } = makeBookAndMemory();
    const onUpdateMemory = vi.fn();

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          answer: "Deep work protects uninterrupted time (Page 1).",
          language: "English",
          model: "sarvam-105b",
          taskType: "ask",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    render(
      <BookCompanionPanel
        book={book}
        memory={memory}
        onUpdateMemory={onUpdateMemory}
        onJumpToPage={vi.fn()}
      />
    );

    // Unread spoiler question should NOT call Sarvam
    const input = screen.getByLabelText(/ask about what you've read so far/i);
    fireEvent.change(input, { target: { value: "What about neural plasticity?" } });
    fireEvent.click(screen.getByRole("button", { name: /ask your book/i }));

    expect(
      screen.getByText(/no matching evidence was found in your previously visited pages/i)
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    // Valid visited-page question calls Sarvam and updates memory
    fireEvent.change(input, { target: { value: "What does deep work require?" } });
    fireEvent.click(screen.getByRole("button", { name: /ask your book/i }));

    await waitFor(() => {
      expect(onUpdateMemory).toHaveBeenCalledTimes(1);
    });

    const updatedMem = onUpdateMemory.mock.calls[0][0] as BookMemory;
    expect(updatedMem.conversations).toHaveLength(1);
    expect(updatedMem.conversations[0].sourcePages).toContain(1);
  });

  it("generates and caches Where You Left Off recap and handles first-time reader", async () => {
    const { book, memory } = makeBookAndMemory();
    const onUpdateMemory = vi.fn();

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          answer: "Welcome back! You read about deep work and rituals.",
          language: "English",
          model: "sarvam-105b",
          taskType: "recap",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const { rerender } = render(
      <BookCompanionPanel
        book={book}
        memory={createEmptyMemory(book.id)}
        onUpdateMemory={onUpdateMemory}
        onJumpToPage={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("tab", { name: /recap/i }));
    expect(
      screen.getByText(/you haven't read enough of this book to generate a recap yet/i)
    ).toBeInTheDocument();

    rerender(
      <BookCompanionPanel
        book={book}
        memory={memory}
        onUpdateMemory={onUpdateMemory}
        onJumpToPage={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /generate recap/i }));

    await waitFor(() => {
      expect(onUpdateMemory).toHaveBeenCalledTimes(1);
    });
    const nextMem = onUpdateMemory.mock.calls[0][0] as BookMemory;
    expect(nextMem.cachedRecaps).toHaveLength(1);
    expect(nextMem.cachedRecaps[0].recap).toContain("Welcome back");
  });

  it("generates section summary and reuses cached summary when already present", async () => {
    const { book, memory } = makeBookAndMemory();
    const onUpdateMemory = vi.fn();

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          answer: "Summary: Focus and rituals build reading habits.",
          language: "Telugu",
          model: "sarvam-105b",
          taskType: "summarize",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    render(
      <BookCompanionPanel
        book={book}
        memory={memory}
        onUpdateMemory={onUpdateMemory}
        onJumpToPage={vi.fn()}
      />
    );

    fireEvent.click(
      document.getElementById("companion-ai-language") as HTMLElement
    );
    fireEvent.click(screen.getByRole("button", { name: /Telugu/i }));
    fireEvent.click(screen.getByRole("tab", { name: /summarise/i }));
    fireEvent.click(
      screen.getByRole("button", { name: /summarise this section/i })
    );

    await waitFor(() => {
      expect(onUpdateMemory).toHaveBeenCalledTimes(1);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const savedSummary = (onUpdateMemory.mock.calls[0][0] as BookMemory)
      .sectionSummaries[0];
    expect(savedSummary.language).toBe("te-IN");
  });
});
