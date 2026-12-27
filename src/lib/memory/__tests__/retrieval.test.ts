import { describe, expect, it } from "vitest";
import { createInitialProgress } from "@/lib/books/progress";
import type { BookDocument } from "@/lib/books/types";
import { createEmptyMemory, recordPageVisit } from "@/lib/memory/history";
import {
  deleteConceptNote,
  mergeConceptNotes,
  parseConceptNotesFromAiText,
} from "@/lib/memory/notes";
import { retrieveRelevantContext } from "@/lib/memory/retrieval";
import { detectBookSections, getSectionForPage } from "@/lib/memory/sections";

function makeSampleBook(): BookDocument {
  const now = "2026-12-27T10:00:00.000Z";
  return {
    id: "book-retrieval",
    title: "Habit Science",
    originalFileName: "habit_science.txt",
    format: "txt",
    fileSize: 3000,
    importedAt: now,
    updatedAt: now,
    totalPages: 4,
    pages: [
      {
        pageNumber: 1,
        content:
          "Chapter 1: Tiny Changes\n\nCompounding habits create remarkable results over years.",
      },
      {
        pageNumber: 2,
        content:
          "Environment design makes good habits obvious and effortless.",
      },
      {
        pageNumber: 3,
        content:
          "Chapter 2: Identity\n\nEvery action is a vote for the type of person you wish to become.",
      },
      {
        pageNumber: 4,
        content:
          "Secret ending spoiler: Marcus wins the championship in the final chapter.",
      },
    ],
    readingProgress: createInitialProgress(4, now),
    bookmarks: [],
  };
}

describe("local lexical retrieval & spoiler protection", () => {
  it("retrieves matching visited passages with page references and excludes unread pages", () => {
    const book = makeSampleBook();
    let mem = createEmptyMemory(book.id);
    mem = recordPageVisit(mem, 1);
    mem = recordPageVisit(mem, 2);
    // Page 4 is unread and beyond currentPage=2
    const result = retrieveRelevantContext({
      book,
      memory: mem,
      query: "What does environment design do for habits?",
      currentPage: 2,
    });

    expect(result.hasEvidence).toBe(true);
    expect(result.sourcePages).toContain(2);
    expect(result.sourcePages).not.toContain(4);
    expect(result.contextText).toContain("Environment design");
    expect(result.contextText).not.toContain("Secret ending spoiler");
  });

  it("prevents spoilers when querying about unread future content", () => {
    const book = makeSampleBook();
    let mem = createEmptyMemory(book.id);
    mem = recordPageVisit(mem, 1);

    const result = retrieveRelevantContext({
      book,
      memory: mem,
      query: "Who wins the championship?",
      currentPage: 1,
    });

    expect(result.hasEvidence).toBe(false);
    expect(result.contextText).toBe("");
  });

  it("enforces maxChars context budget", () => {
    const book = makeSampleBook();
    let mem = createEmptyMemory(book.id);
    mem = recordPageVisit(mem, 1);
    mem = recordPageVisit(mem, 2);

    const result = retrieveRelevantContext({
      book,
      memory: mem,
      query: "habits environment",
      currentPage: 2,
      maxChars: 90,
    });

    expect(result.contextText.length).toBeLessThanOrEqual(90);
  });
});

describe("section detection & concept notes", () => {
  it("detects TXT chapter headings without fabricating PDF chapters", () => {
    const txtBook = makeSampleBook();
    const sections = detectBookSections(txtBook);
    expect(sections).toHaveLength(2);
    expect(sections[0].title).toContain("Chapter 1");
    expect(sections[1].title).toContain("Chapter 2");
    expect(getSectionForPage(sections, 2)?.id).toBe(sections[0].id);

    const pdfBook: BookDocument = { ...txtBook, format: "pdf" };
    const pdfSections = detectBookSections(pdfBook);
    expect(pdfSections[0].detectedHeading).toBe(false);
    expect(pdfSections[0].title).toBe("Pages 1–4");
  });

  it("parses, merges duplicates, and deletes concept/character notes", () => {
    const parsed = parseConceptNotesFromAiText(
      "- [concept] Compounding: Small gains add up.\n- [character] Marcus: Determined athlete."
    );
    expect(parsed).toHaveLength(2);

    const first = mergeConceptNotes([], parsed, [1]);
    expect(first).toHaveLength(2);

    const merged = mergeConceptNotes(
      first,
      [{ name: "compounding", kind: "concept", description: "Small gains add up over time." }],
      [2]
    );
    expect(merged).toHaveLength(2);
    expect(merged[0].sourcePages).toEqual([1, 2]);

    const afterDelete = deleteConceptNote(merged, merged[1].id);
    expect(afterDelete).toHaveLength(1);
  });
});
