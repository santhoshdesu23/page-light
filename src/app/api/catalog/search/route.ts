import { NextResponse } from "next/server";
import { searchOpenCatalogs } from "@/lib/catalog/search";
import type {
  CatalogAvailability,
  CatalogSearchFilters,
  CatalogSource,
} from "@/lib/catalog/types";

export const maxDuration = 30;

const VALID_SOURCES = new Set<CatalogSource>([
  "open-library",
  "gutenberg",
  "wikisource",
]);

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { error: "Request body must be a JSON object." },
      { status: 400 }
    );
  }

  const record = body as Record<string, unknown>;
  const query = typeof record.query === "string" ? record.query.trim() : "";
  const author = typeof record.author === "string" ? record.author.trim() : "";
  const title = typeof record.title === "string" ? record.title.trim() : "";
  const subject = typeof record.subject === "string" ? record.subject.trim() : "";
  const isbn = typeof record.isbn === "string" ? record.isbn.trim() : "";
  const language =
    typeof record.language === "string" ? record.language.trim() : "";
  const year = typeof record.year === "string" ? record.year.trim() : "";
  const format = typeof record.format === "string" ? record.format.trim() : "";
  const availability =
    typeof record.availability === "string"
      ? (record.availability.trim() as CatalogAvailability | "")
      : "";
  const page =
    typeof record.page === "number" && record.page >= 1
      ? Math.floor(record.page)
      : 1;

  if (!query && !author && !title && !subject && !isbn) {
    return NextResponse.json(
      { error: "Enter a search query, title, author, subject, or ISBN." },
      { status: 400 }
    );
  }

  const sources = Array.isArray(record.sources)
    ? record.sources.filter((s): s is CatalogSource =>
        VALID_SOURCES.has(s as CatalogSource)
      )
    : undefined;

  const filters: CatalogSearchFilters = {
    query,
    author,
    title,
    subject,
    language,
    isbn,
    year,
    sources,
    availability,
    format,
    page,
  };

  try {
    const response = await searchOpenCatalogs(filters);
    return NextResponse.json(response, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Failed to search open book libraries." },
      { status: 502 }
    );
  }
}
