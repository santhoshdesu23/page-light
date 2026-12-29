"use client";

import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  BookOpen,
  Download,
  ExternalLink,
  Filter,
  Heart,
  Library,
  Loader2,
  Search,
  X,
} from "lucide-react";
import { LanguageSelector } from "@/components/i18n/LanguageSelector";
import { createInitialProgress } from "@/lib/books/progress";
import { saveBook } from "@/lib/books/storage";
import type { BookDocument, BookPage } from "@/lib/books/types";
import { sanitizeCoverUrl } from "@/lib/catalog/normalization";
import type {
  BookSearchResult,
  CatalogAvailability,
  CatalogSearchResponse,
  CatalogSource,
  ProviderStatus,
} from "@/lib/catalog/types";

function generateImportedBookId(fallbackId: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `cat-${fallbackId}-${Date.now()}`;
}

interface BookCatalogSearchProps {
  onImportBook: (book: BookDocument) => void;
  onOpenBook: (book: BookDocument) => void;
  onAddToWishlist: (result: BookSearchResult) => void;
}

const SOURCE_OPTIONS: Array<{ id: CatalogSource; label: string }> = [
  { id: "open-library", label: "Open Library" },
  { id: "gutenberg", label: "Project Gutenberg" },
  { id: "wikisource", label: "Wikisource" },
];

const AVAILABILITY_LABELS: Record<CatalogAvailability, string> = {
  OPEN_ACCESS: "Open Access",
  PUBLIC_DOMAIN: "Public Domain",
  BORROW_REQUIRED: "Borrow Required",
  EXTERNAL_READING: "Read on Source",
  DOWNLOADABLE: "Downloadable TXT",
  UNKNOWN: "Check Source Rights",
};

export function BookCatalogSearch({
  onImportBook,
  onOpenBook,
  onAddToWishlist,
}: BookCatalogSearchProps) {
  const [query, setQuery] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [author, setAuthor] = useState("");
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [language, setLanguage] = useState("");
  const [isbn, setIsbn] = useState("");
  const [year, setYear] = useState("");
  const [availability, setAvailability] = useState<CatalogAvailability | "">("");
  const [format, setFormat] = useState("");
  const [selectedSources, setSelectedSources] = useState<CatalogSource[]>([
    "open-library",
    "gutenberg",
    "wikisource",
  ]);
  const [page, setPage] = useState(1);
  const [results, setResults] = useState<BookSearchResult[]>([]);
  const [providerStatus, setProviderStatus] = useState<ProviderStatus[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [failedCovers, setFailedCovers] = useState<Record<string, true>>({});

  function toggleSource(src: CatalogSource) {
    setSelectedSources((prev) =>
      prev.includes(src)
        ? prev.length > 1
          ? prev.filter((s) => s !== src)
          : prev
        : [...prev, src]
    );
  }

  async function runSearch(targetPage: number = 1) {
    if (
      !query.trim() &&
      !author.trim() &&
      !title.trim() &&
      !subject.trim() &&
      !isbn.trim()
    ) {
      setErrorMessage("Enter a book title, author, topic, or ISBN to search.");
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setImportNotice(null);
    setHasSearched(true);
    setPage(targetPage);

    try {
      const response = await fetch("/api/catalog/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query,
          author,
          title,
          subject,
          language,
          isbn,
          year,
          availability,
          format,
          sources: selectedSources,
          page: targetPage,
        }),
      });
      const data = (await response.json()) as CatalogSearchResponse & {
        error?: string;
      };
      if (!response.ok) {
        throw new Error(data.error || "Catalog search failed.");
      }
      setResults(data.results ?? []);
      setProviderStatus(data.providerStatus ?? []);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Network error while searching open libraries."
      );
      setResults([]);
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void runSearch(1);
  }

  function handleClearAll() {
    setQuery("");
    setAuthor("");
    setTitle("");
    setSubject("");
    setLanguage("");
    setIsbn("");
    setYear("");
    setAvailability("");
    setFormat("");
    setSelectedSources(["open-library", "gutenberg", "wikisource"]);
    setResults([]);
    setProviderStatus([]);
    setHasSearched(false);
    setErrorMessage(null);
    setImportNotice(null);
  }

  async function handleImport(item: BookSearchResult) {
    if (!item.importable || !item.downloadUrl) return;
    setImportingId(item.id);
    setImportNotice(null);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/catalog/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          downloadUrl: item.downloadUrl,
          source: item.source,
          title: item.title,
          author: item.authors[0] ?? "",
          sourceUrl: item.sourceUrl,
          license: item.license ?? "",
        }),
      });
      const data = (await res.json()) as {
        title?: string;
        pages?: BookPage[];
        totalPages?: number;
        fileSize?: number;
        error?: string;
      };
      if (!res.ok || !data.pages) {
        throw new Error(data.error || "Could not import this book.");
      }

      const now = new Date().toISOString();
      const newBook: BookDocument = {
        id: generateImportedBookId(item.id),
        title: data.title || item.title,
        originalFileName: `${item.id}.txt`,
        format: "txt",
        fileSize: data.fileSize ?? 0,
        importedAt: now,
        updatedAt: now,
        totalPages: data.totalPages ?? data.pages.length,
        pages: data.pages,
        readingProgress: createInitialProgress(
          data.totalPages ?? data.pages.length
        ),
        bookmarks: [],
      };
      await saveBook(newBook);
      onImportBook(newBook);
      onOpenBook(newBook);
    } catch (err) {
      setImportNotice(
        err instanceof Error ? err.message : "Failed to import book."
      );
    } finally {
      setImportingId(null);
    }
  }

  return (
    <section
      id="catalog-search"
      aria-labelledby="catalog-search-heading"
      className="mx-auto w-full max-w-5xl px-4 pb-10 sm:px-6"
    >
      <div className="space-y-5 rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-5 shadow-xs sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--pl-border)] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Library
                className="h-5 w-5 text-[var(--pl-accent)]"
                aria-hidden="true"
              />
              <h2
                id="catalog-search-heading"
                className="text-2xl font-bold tracking-tight text-[var(--pl-fg)]"
              >
                Discover Your Next Book
              </h2>
            </div>
            <p className="mt-1 text-sm text-[var(--pl-muted)]">
              Find books by title, author, topic or language across Free Books &
              Open Libraries.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {SOURCE_OPTIONS.map((src) => {
              const active = selectedSources.includes(src.id);
              return (
                <button
                  key={src.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleSource(src.id)}
                  className={`rounded-full px-2.5 py-1 font-semibold cursor-pointer ${
                    active
                      ? "bg-[var(--pl-accent-soft)] text-[var(--pl-accent)] border border-[var(--pl-accent)]"
                      : "border border-[var(--pl-border)] bg-[var(--pl-bg)] text-[var(--pl-muted)]"
                  }`}
                >
                  {src.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Conventional Horizontal Search Bar */}
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--pl-muted)]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search books, authors, ISBN or topics..."
                aria-label="Search books, authors, ISBN or topics"
                className="w-full rounded-xl border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] py-2.5 pr-9 pl-9 text-sm text-[var(--pl-fg)] placeholder:text-[var(--pl-muted)] focus:border-[var(--pl-accent)] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery("")}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-[var(--pl-muted)] hover:text-[var(--pl-fg)] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                aria-expanded={showFilters}
                onClick={() => setShowFilters((prev) => !prev)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--pl-fg)] hover:border-[var(--pl-accent)] cursor-pointer"
              >
                <Filter className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Filters</span>
              </button>

              <button
                type="submit"
                disabled={isLoading}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--pl-accent)] px-5 py-2.5 text-xs font-semibold text-[var(--pl-accent-fg)] hover:bg-[var(--pl-accent-hover)] disabled:opacity-60 cursor-pointer sm:flex-none"
              >
                {isLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Search</span>
              </button>
            </div>
          </div>

          {/* Expandable Filters Drawer */}
          {showFilters && (
            <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] p-4 space-y-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Book Name / Title"
                  aria-label="Filter by Book Name or Title"
                  className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3 py-2 text-[var(--pl-fg)] placeholder:text-[var(--pl-muted)]"
                />
                <input
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="Author"
                  aria-label="Filter by Author"
                  className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3 py-2 text-[var(--pl-fg)] placeholder:text-[var(--pl-muted)]"
                />
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Theme / Subject"
                  aria-label="Filter by Theme or Subject"
                  className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3 py-2 text-[var(--pl-fg)] placeholder:text-[var(--pl-muted)]"
                />
                <input
                  type="text"
                  value={isbn}
                  onChange={(e) => setIsbn(e.target.value)}
                  placeholder="Edition / ISBN"
                  aria-label="Filter by Edition or ISBN"
                  className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3 py-2 text-[var(--pl-fg)] placeholder:text-[var(--pl-muted)]"
                />
                <input
                  type="text"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  placeholder="Publication year (e.g. 1925)"
                  aria-label="Filter by Publication year"
                  className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3 py-2 text-[var(--pl-fg)] placeholder:text-[var(--pl-muted)]"
                />
                <LanguageSelector
                  id="catalog-filter-language"
                  value={language || "auto"}
                  includeAuto
                  autoLabel="Any Language"
                  compact
                  onChange={(c) => setLanguage(c === "auto" ? "" : c)}
                />
                <select
                  aria-label="Filter by access type"
                  value={availability}
                  onChange={(e) =>
                    setAvailability(e.target.value as CatalogAvailability | "")
                  }
                  className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3 py-2 text-[var(--pl-fg)]"
                >
                  <option value="">Any Access Type</option>
                  <option value="OPEN_ACCESS">Open Access</option>
                  <option value="DOWNLOADABLE">Downloadable TXT</option>
                  <option value="BORROW_REQUIRED">Borrow Required</option>
                  <option value="EXTERNAL_READING">External Reading</option>
                </select>
                <input
                  type="text"
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                  placeholder="Format (TXT, EPUB, Web)"
                  aria-label="Filter by Format"
                  className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3 py-2 text-[var(--pl-fg)] placeholder:text-[var(--pl-muted)]"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="text-xs font-semibold text-[var(--pl-accent)] hover:underline cursor-pointer"
                >
                  Clear Filters
                </button>
              </div>
            </div>
          )}
        </form>

        {providerStatus.some((p) => !p.ok) && (
          <div className="flex flex-wrap gap-2 text-[11px] text-[var(--pl-muted)]">
            {providerStatus
              .filter((p) => !p.ok)
              .map((p) => (
                <span
                  key={p.source}
                  className="rounded-md border border-[var(--pl-border)] bg-[var(--pl-bg)] px-2.5 py-1"
                >
                  {p.source}: temporarily unavailable ({p.error})
                </span>
              ))}
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-[var(--pl-danger-border)] bg-[var(--pl-danger-bg)] p-3 text-xs text-[var(--pl-danger-fg)]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        {importNotice && (
          <p className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] p-3 text-xs text-[var(--pl-fg)]">
            {importNotice}
          </p>
        )}

        {hasSearched && !isLoading && results.length === 0 && !errorMessage && (
          <div className="rounded-xl border border-dashed border-[var(--pl-border)] bg-[var(--pl-bg)] p-6 text-center text-xs text-[var(--pl-muted)]">
            No matching books found. Try broadening your search or clearing
            filters.
          </div>
        )}

        {results.length > 0 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {results.map((item) => (
                <article
                  key={item.id}
                  className="flex flex-col justify-between rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] p-4 text-xs"
                >
                  <div className="space-y-2">
                    <div className="flex gap-3">
                      {(() => {
                        const safeCover = !failedCovers[item.id]
                          ? sanitizeCoverUrl(
                              item.coverUrl,
                              item.source === "gutenberg"
                                ? "https://www.gutenberg.org"
                                : "https://covers.openlibrary.org"
                            )
                          : undefined;
                        if (safeCover) {
                          return (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={safeCover}
                              alt={`Cover for ${item.title}`}
                              onError={() =>
                                setFailedCovers((prev) =>
                                  prev[item.id] ? prev : { ...prev, [item.id]: true }
                                )
                              }
                              className="h-20 w-14 shrink-0 rounded-md border border-[var(--pl-border)] bg-[var(--pl-surface-muted)] object-cover"
                            />
                          );
                        }
                        return (
                          <div
                            aria-label={`Fallback cover for ${item.title}`}
                            className="flex h-20 w-14 shrink-0 flex-col items-center justify-center rounded-md border border-[var(--pl-border)] bg-[var(--pl-surface-muted)] text-[var(--pl-muted)]"
                          >
                            <BookOpen className="h-5 w-5" aria-hidden="true" />
                          </div>
                        );
                      })()}
                      <div className="min-w-0 flex-1 space-y-1">
                        <span className="inline-block rounded bg-[var(--pl-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--pl-accent)]">
                          {item.sourceLabel}
                        </span>
                        <h3 className="line-clamp-2 text-sm font-bold text-[var(--pl-fg)]">
                          {item.title}
                        </h3>
                        <p className="truncate text-[var(--pl-muted)]">
                          {item.authors.join(", ")}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 text-[10px] text-[var(--pl-muted)]">
                      <span className="rounded bg-[var(--pl-surface)] px-1.5 py-0.5 border border-[var(--pl-border)]">
                        {AVAILABILITY_LABELS[item.availability]}
                      </span>
                      <span className="rounded bg-[var(--pl-surface)] px-1.5 py-0.5 border border-[var(--pl-border)]">
                        {item.format}
                      </span>
                      <span className="rounded bg-[var(--pl-surface)] px-1.5 py-0.5 border border-[var(--pl-border)]">
                        {item.language}
                      </span>
                      {item.publicationYear && (
                        <span className="rounded bg-[var(--pl-surface)] px-1.5 py-0.5 border border-[var(--pl-border)]">
                          {item.publicationYear}
                        </span>
                      )}
                      {item.isbn && (
                        <span className="rounded bg-[var(--pl-surface)] px-1.5 py-0.5 border border-[var(--pl-border)]">
                          ISBN {item.isbn}
                        </span>
                      )}
                    </div>

                    <p className="text-[10px] leading-relaxed text-[var(--pl-muted)]">
                      {item.rightsNotice}
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[var(--pl-border)] pt-3">
                    {item.importable && item.downloadUrl && (
                      <button
                        type="button"
                        disabled={importingId === item.id}
                        onClick={() => void handleImport(item)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[var(--pl-accent)] px-2.5 py-1.5 font-semibold text-[var(--pl-accent-fg)] hover:bg-[var(--pl-accent-hover)] disabled:opacity-60 cursor-pointer"
                      >
                        {importingId === item.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Download className="h-3 w-3" />
                        )}
                        <span>Read in PageLight</span>
                      </button>
                    )}

                    {item.availability === "BORROW_REQUIRED" && (
                      <a
                        href={item.readUrl ?? item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--pl-accent)] bg-[var(--pl-accent-soft)] px-2.5 py-1.5 font-semibold text-[var(--pl-accent)]"
                      >
                        <span>Borrow on Open Library</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}

                    {item.availability !== "BORROW_REQUIRED" && (
                      <a
                        href={item.readUrl ?? item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-2.5 py-1.5 font-semibold text-[var(--pl-fg)] hover:border-[var(--pl-accent)]"
                      >
                        <span>
                          {item.availability === "OPEN_ACCESS"
                            ? "Read Online"
                            : "Open Source"}
                        </span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => onAddToWishlist(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-2.5 py-1.5 font-medium text-[var(--pl-muted)] hover:text-[var(--pl-fg)] cursor-pointer"
                    >
                      <Heart className="h-3 w-3" />
                      <span>Wishlist</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-[var(--pl-border)] pt-3 text-xs">
              <button
                type="button"
                disabled={page <= 1 || isLoading}
                onClick={() => void runSearch(page - 1)}
                className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3 py-1.5 font-semibold disabled:opacity-45 cursor-pointer"
              >
                Previous
              </button>
              <span className="text-[var(--pl-muted)]">Page {page}</span>
              <button
                type="button"
                disabled={results.length === 0 || isLoading}
                onClick={() => void runSearch(page + 1)}
                className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3 py-1.5 font-semibold disabled:opacity-45 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
