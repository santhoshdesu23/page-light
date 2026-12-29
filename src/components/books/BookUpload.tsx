"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  Upload,
} from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { extractPdfFromFile } from "@/lib/books/pdf-extractor";
import { createInitialProgress } from "@/lib/books/progress";
import { saveBook } from "@/lib/books/storage";
import { BookExtractionError, extractTxtFromFile } from "@/lib/books/txt-extractor";
import type { BookDocument, ExtractionProgress } from "@/lib/books/types";
import {
  deriveBookTitle,
  formatFileSize,
  validateBookFile,
} from "@/lib/books/validation";

interface BookUploadProps {
  onBookImported: (book: BookDocument) => void;
  onOpenBook: (book: BookDocument) => void;
}

export function BookUpload({ onBookImported, onOpenBook }: BookUploadProps) {
  const { dict } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<ExtractionProgress | null>(null);
  const [selectedFileInfo, setSelectedFileInfo] = useState<{
    name: string;
    size: number;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [importedBook, setImportedBook] = useState<BookDocument | null>(null);

  async function processFile(file: File) {
    if (isProcessing) return;

    setErrorMessage(null);
    setImportedBook(null);
    setSelectedFileInfo({ name: file.name, size: file.size });

    const validation = validateBookFile(file);
    if (!validation.ok) {
      setErrorMessage(validation.error);
      return;
    }

    setIsProcessing(true);
    setProgress({
      stage: "reading",
      message: "Reading file...",
    });

    try {
      const pages =
        validation.format === "pdf"
          ? await extractPdfFromFile(file, setProgress)
          : await extractTxtFromFile(file, setProgress);

      setProgress({
        stage: "saving",
        message: "Saving book to your browser library...",
      });

      const now = new Date().toISOString();
      const id =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `book-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      const newBook: BookDocument = {
        id,
        title: deriveBookTitle(file.name),
        originalFileName: file.name,
        format: validation.format,
        fileSize: file.size,
        importedAt: now,
        updatedAt: now,
        totalPages: pages.length,
        pages,
        readingProgress: createInitialProgress(pages.length, now),
        bookmarks: [],
      };

      await saveBook(newBook);
      setImportedBook(newBook);
      onBookImported(newBook);
    } catch (error) {
      if (error instanceof BookExtractionError) {
        setErrorMessage(error.message);
      } else if (error instanceof Error && error.message) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage(
          "Could not process this file. Please try another PDF or TXT book."
        );
      }
    } finally {
      setIsProcessing(false);
      setProgress(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) {
      void processFile(file);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!isDragging) {
      setIsDragging(true);
    }
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
  }

  function handleResetUpload() {
    setSelectedFileInfo(null);
    setErrorMessage(null);
    setImportedBook(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  return (
    <div className="rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-5 shadow-xs sm:p-6">
      <div>
        <h3 className="text-xl font-bold tracking-tight text-[var(--pl-fg)]">
          {dict.upload.title}
        </h3>
        <p className="mt-1 text-sm text-[var(--pl-muted)]">
          {dict.upload.subtitle}
        </p>
      </div>

      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={`mt-4 flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors ${
          isDragging
            ? "border-[var(--pl-accent)] bg-[var(--pl-accent-soft)]/50"
            : "border-[var(--pl-border-strong)] bg-[var(--pl-bg)]"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.txt,application/pdf,text/plain"
          onChange={handleFileChange}
          aria-label="Upload a PDF or TXT book"
          disabled={isProcessing}
          className="sr-only"
          id="book-file-input"
        />

        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--pl-accent-soft)] text-[var(--pl-accent)]">
          {isProcessing ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          ) : (
            <Upload className="h-5 w-5" aria-hidden="true" />
          )}
        </span>

        <p className="mt-3 text-sm font-medium text-[var(--pl-fg)]">
          {isProcessing
            ? progress?.message || "Processing book..."
            : "Drag and drop your PDF or TXT book here"}
        </p>

        <p className="mt-1 text-xs text-[var(--pl-muted)]">
          Supports text-based PDF (up to 20 MB) and UTF-8 TXT (up to 2 MB) ·
          Processed locally in your browser
        </p>

        {isProcessing && progress?.totalPages && progress.currentPage ? (
          <div className="mt-4 w-full max-w-xs">
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#E6E0D4]">
              <div
                className="h-full bg-[var(--pl-accent)] transition-all"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((progress.currentPage / progress.totalPages) * 100)
                  )}%`,
                }}
              />
            </div>
            <p className="mt-1.5 text-xs text-[var(--pl-muted)]">
              Page {progress.currentPage} of {progress.totalPages}
            </p>
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--pl-accent)] px-4 py-2 text-sm font-semibold text-[var(--pl-accent-fg)] transition-colors hover:bg-[var(--pl-accent-hover)] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] cursor-pointer"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span>Browse files</span>
            </button>
          </div>
        )}
      </div>

      {selectedFileInfo && !errorMessage && !importedBook && (
        <div className="mt-3 flex items-center justify-between rounded-lg border border-[var(--pl-border)] bg-[var(--pl-bg)] px-3.5 py-2 text-xs text-[var(--pl-muted)]">
          <span className="truncate font-medium text-[var(--pl-fg)]">
            {selectedFileInfo.name}
          </span>
          <span className="ml-3 shrink-0">
            {formatFileSize(selectedFileInfo.size)}
          </span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-[var(--pl-danger-border)] bg-[var(--pl-danger-bg)] p-3.5"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pl-danger-fg)]"
            aria-hidden="true"
          />
          <div className="flex-1 text-sm text-[var(--pl-danger-fg)]">
            <p className="font-semibold text-[var(--pl-danger-fg)]">Upload could not be completed</p>
            <p className="mt-0.5">{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={handleResetUpload}
            className="rounded-md px-2 py-1 text-xs font-medium text-[var(--pl-danger-fg)] hover:bg-[var(--pl-surface-muted)] cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {importedBook && (
        <div
          role="status"
          className="mt-4 flex flex-col gap-3 rounded-xl border border-[var(--pl-border-strong)] bg-[var(--pl-accent-soft)] p-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--pl-accent)]"
              aria-hidden="true"
            />
            <div className="text-sm">
              <p className="font-semibold text-[var(--pl-fg)]">
                {importedBook.title} is ready to read
              </p>
              <p className="text-xs text-[var(--pl-muted)]">
                {importedBook.totalPages}{" "}
                {importedBook.format === "pdf" ? "pages" : "sections"} ·{" "}
                {formatFileSize(importedBook.fileSize)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenBook(importedBook)}
              className="rounded-lg bg-[var(--pl-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--pl-accent-fg)] transition-colors hover:bg-[var(--pl-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] cursor-pointer"
            >
              Open in Reader
            </button>
            <button
              type="button"
              onClick={handleResetUpload}
              className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3 py-2 text-xs font-medium text-[var(--pl-muted)] hover:bg-[var(--pl-surface-muted)] cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
