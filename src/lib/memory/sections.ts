import type { BookDocument } from "@/lib/books/types";
import type { SectionInfo } from "./types";

const CHAPTER_HEADING_REGEX =
  /^(chapter\s+(?:\d+|[ivxlcdm]+)|part\s+(?:\d+|[ivxlcdm]+)|section\s+\d+|prologue|epilogue|introduction|preface)\b[:.\-\s]*/i;

const DEFAULT_PDF_GROUP_SIZE = 5;

export function detectBookSections(book: BookDocument): SectionInfo[] {
  if (book.pages.length === 0) return [];

  if (book.format === "txt") {
    const sections: SectionInfo[] = [];
    let currentStart = 1;
    let currentTitle = "Section 1";
    let detected = false;

    for (const page of book.pages) {
      const firstLine =
        page.content
          .split(/\n/)
          .map((l) => l.trim())
          .find(Boolean) ?? "";

      const match = firstLine.match(CHAPTER_HEADING_REGEX);
      if (match && firstLine.length <= 90) {
        if (page.pageNumber > currentStart) {
          sections.push({
            id: `sec-${currentStart}-${page.pageNumber - 1}`,
            title: currentTitle,
            startPage: currentStart,
            endPage: page.pageNumber - 1,
            detectedHeading: detected,
          });
        }
        currentStart = page.pageNumber;
        currentTitle = firstLine;
        detected = true;
      }
    }

    sections.push({
      id: `sec-${currentStart}-${book.totalPages}`,
      title: currentTitle,
      startPage: currentStart,
      endPage: book.totalPages,
      detectedHeading: detected,
    });

    return sections;
  }

  // For PDFs, group into neutral page ranges without fabricating chapter titles
  const sections: SectionInfo[] = [];
  for (let start = 1; start <= book.totalPages; start += DEFAULT_PDF_GROUP_SIZE) {
    const end = Math.min(start + DEFAULT_PDF_GROUP_SIZE - 1, book.totalPages);
    const title = start === end ? `Page ${start}` : `Pages ${start}–${end}`;
    sections.push({
      id: `sec-${start}-${end}`,
      title,
      startPage: start,
      endPage: end,
      detectedHeading: false,
    });
  }
  return sections;
}

export function getSectionForPage(
  sections: SectionInfo[],
  pageNumber: number
): SectionInfo | null {
  return (
    sections.find(
      (sec) => pageNumber >= sec.startPage && pageNumber <= sec.endPage
    ) ?? null
  );
}
