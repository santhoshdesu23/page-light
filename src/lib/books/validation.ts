import type { BookFormat } from "./types";

export const MAX_PDF_BYTES = 20 * 1024 * 1024; // 20 MB
export const MAX_TXT_BYTES = 2 * 1024 * 1024; // 2 MB

const PDF_MIME_TYPES = new Set([
  "application/pdf",
  "application/x-pdf",
]);

const TXT_MIME_TYPES = new Set([
  "text/plain",
  "text/markdown",
]);

export type FileValidationResult =
  | { ok: true; format: BookFormat }
  | { ok: false; error: string };

export function validateBookFile(file: {
  name: string;
  size: number;
  type?: string;
}): FileValidationResult {
  const fileName = file.name.trim();
  const lower = fileName.toLowerCase();

  let format: BookFormat | null = null;
  if (lower.endsWith(".pdf")) {
    format = "pdf";
  } else if (lower.endsWith(".txt")) {
    format = "txt";
  }

  if (!format) {
    return {
      ok: false,
      error: "Unsupported file type. Please upload a .pdf or .txt file.",
    };
  }

  if (file.size <= 0) {
    return {
      ok: false,
      error: "This file is empty. Please choose a readable PDF or TXT book.",
    };
  }

  const mime = (file.type ?? "").trim().toLowerCase();
  if (mime) {
    if (format === "pdf" && !PDF_MIME_TYPES.has(mime)) {
      return {
        ok: false,
        error: "File content type does not match a valid PDF document.",
      };
    }
    if (format === "txt" && !TXT_MIME_TYPES.has(mime) && !mime.startsWith("text/")) {
      return {
        ok: false,
        error: "File content type does not match a plain text document.",
      };
    }
  }

  const maxBytes = format === "pdf" ? MAX_PDF_BYTES : MAX_TXT_BYTES;
  if (file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    return {
      ok: false,
      error: `${format.toUpperCase()} files must be ${maxMb} MB or smaller.`,
    };
  }

  return { ok: true, format };
}

export function hasPdfMagicHeader(buffer: ArrayBuffer): boolean {
  const bytes = new Uint8Array(buffer.slice(0, 1024));
  const header = new TextDecoder("ascii").decode(bytes);
  return header.includes("%PDF-");
}

export function deriveBookTitle(fileName: string): string {
  const withoutExt = fileName.replace(/\.(pdf|txt)$/i, "");
  const cleaned = withoutExt.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  return cleaned || "Untitled Book";
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}
