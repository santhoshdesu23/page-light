import type { BookPage, ExtractionProgress } from "./types";

export const DEFAULT_TXT_SECTION_CHARS = 2400;

export class BookExtractionError extends Error {
  readonly code:
    | "EMPTY_CONTENT"
    | "INVALID_FILE"
    | "ENCRYPTED_PDF"
    | "SCANNED_OR_EMPTY_PDF"
    | "EXTRACTION_FAILED";

  constructor(
    code:
      | "EMPTY_CONTENT"
      | "INVALID_FILE"
      | "ENCRYPTED_PDF"
      | "SCANNED_OR_EMPTY_PDF"
      | "EXTRACTION_FAILED",
    message: string
  ) {
    super(message);
    this.name = "BookExtractionError";
    this.code = code;
  }
}

export function extractTxtPages(
  rawText: string,
  targetCharsPerSection = DEFAULT_TXT_SECTION_CHARS
): BookPage[] {
  const withoutBom = rawText.replace(/^\uFEFF/, "");
  const normalized = withoutBom.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();

  if (!normalized) {
    throw new BookExtractionError(
      "EMPTY_CONTENT",
      "This text file contains no readable content."
    );
  }

  const paragraphs = normalized
    .split(/\n\s*\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const pages: BookPage[] = [];
  let currentParagraphs: string[] = [];
  let currentLength = 0;

  for (const paragraph of paragraphs) {
    const addition = paragraph.length + (currentParagraphs.length > 0 ? 2 : 0);

    if (
      currentParagraphs.length > 0 &&
      currentLength + addition > targetCharsPerSection
    ) {
      pages.push({
        pageNumber: pages.length + 1,
        content: currentParagraphs.join("\n\n"),
      });
      currentParagraphs = [paragraph];
      currentLength = paragraph.length;
    } else {
      currentParagraphs.push(paragraph);
      currentLength += addition;
    }
  }

  if (currentParagraphs.length > 0) {
    pages.push({
      pageNumber: pages.length + 1,
      content: currentParagraphs.join("\n\n"),
    });
  }

  return pages;
}

export async function extractTxtFromFile(
  file: File,
  onProgress?: (progress: ExtractionProgress) => void
): Promise<BookPage[]> {
  onProgress?.({
    stage: "reading",
    message: "Reading text file...",
  });

  const buffer = await file.arrayBuffer();
  const text = new TextDecoder("utf-8", { fatal: false }).decode(buffer);

  onProgress?.({
    stage: "extracting",
    message: "Organizing readable sections...",
  });

  return extractTxtPages(text);
}
