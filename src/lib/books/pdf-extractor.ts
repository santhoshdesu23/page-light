import { BookExtractionError } from "./txt-extractor";
import type { BookPage, ExtractionProgress } from "./types";
import { hasPdfMagicHeader } from "./validation";

export const MIN_MEANINGFUL_PDF_CHARS = 20;

interface PdfTextItemLike {
  str?: string;
  hasEOL?: boolean;
  transform?: number[];
}

export function reconstructPdfPageText(items: PdfTextItemLike[]): string {
  const lines: string[] = [];
  let currentLine = "";
  let lastY: number | null = null;

  for (const item of items) {
    const text = item.str ?? "";
    const y = Array.isArray(item.transform) ? item.transform[5] : null;

    if (lastY !== null && y !== null) {
      const yDiff = Math.abs(lastY - y);
      if (yDiff > 18) {
        if (currentLine.trim()) {
          lines.push(currentLine.trimEnd());
          currentLine = "";
        }
        if (lines.length > 0 && lines[lines.length - 1] !== "") {
          lines.push("");
        }
      } else if (yDiff > 4) {
        if (currentLine.trim()) {
          lines.push(currentLine.trimEnd());
          currentLine = "";
        }
      }
    }

    if (text) {
      if (
        currentLine &&
        !currentLine.endsWith(" ") &&
        !text.startsWith(" ")
      ) {
        currentLine += " ";
      }
      currentLine += text;
    }

    if (item.hasEOL && currentLine.trim()) {
      lines.push(currentLine.trimEnd());
      currentLine = "";
    }

    if (y !== null) {
      lastY = y;
    }
  }

  if (currentLine.trim()) {
    lines.push(currentLine.trimEnd());
  }

  return lines
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function extractPdfFromFile(
  file: File,
  onProgress?: (progress: ExtractionProgress) => void
): Promise<BookPage[]> {
  onProgress?.({
    stage: "reading",
    message: "Reading PDF file...",
  });

  const buffer = await file.arrayBuffer();
  if (!hasPdfMagicHeader(buffer)) {
    throw new BookExtractionError(
      "INVALID_FILE",
      "This file does not appear to be a valid PDF document."
    );
  }

  const pdfjsLib = await import("pdfjs-dist");
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  let pdfDocument: Awaited<ReturnType<typeof pdfjsLib.getDocument>["promise"]>;
  try {
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(buffer),
    });
    pdfDocument = await loadingTask.promise;
  } catch (error) {
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    const name = error instanceof Error ? error.name : "";
    if (name === "PasswordException" || message.includes("password")) {
      throw new BookExtractionError(
        "ENCRYPTED_PDF",
        "This PDF is password-protected or encrypted and cannot be opened."
      );
    }
    throw new BookExtractionError(
      "INVALID_FILE",
      "Could not read this PDF. The file may be corrupted or unsupported."
    );
  }

  const totalPages = pdfDocument.numPages;
  if (totalPages <= 0) {
    throw new BookExtractionError(
      "SCANNED_OR_EMPTY_PDF",
      "This PDF contains no pages."
    );
  }

  const pages: BookPage[] = [];
  let totalMeaningfulChars = 0;

  try {
    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      onProgress?.({
        stage: "extracting",
        currentPage: pageNum,
        totalPages,
        message: `Extracting page ${pageNum} of ${totalPages}...`,
      });

      const page = await pdfDocument.getPage(pageNum);
      const textContent = await page.getTextContent();
      const pageText = reconstructPdfPageText(
        textContent.items as PdfTextItemLike[]
      );

      totalMeaningfulChars += pageText.replace(/\s+/g, "").length;

      pages.push({
        pageNumber: pageNum,
        content: pageText,
      });

      if (pageNum % 5 === 0) {
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }
  } catch (error) {
    if (error instanceof BookExtractionError) {
      throw error;
    }
    throw new BookExtractionError(
      "EXTRACTION_FAILED",
      "Failed while extracting text from this PDF."
    );
  } finally {
    await pdfDocument.cleanup?.();
  }

  if (totalMeaningfulChars < MIN_MEANINGFUL_PDF_CHARS) {
    throw new BookExtractionError(
      "SCANNED_OR_EMPTY_PDF",
      "No selectable text was found in this PDF. This version supports text-based PDFs; OCR for scanned image PDFs is planned for a future update."
    );
  }

  return pages;
}
