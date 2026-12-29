import { resolveLanguageCode } from "@/lib/i18n/languages";
import { sanitizeCoverUrl } from "../normalization";
import { PAGELIGHT_USER_AGENT } from "../rights";
import type {
  BookSearchResult,
  CatalogAvailability,
  CatalogSearchFilters,
} from "../types";

const OPEN_LIBRARY_LANG_MAP: Record<string, string> = {
  "en-IN": "eng",
  "hi-IN": "hin",
  "te-IN": "tel",
  "ta-IN": "tam",
  "bn-IN": "ben",
  "mr-IN": "mar",
  "gu-IN": "guj",
  "kn-IN": "kan",
  "ml-IN": "mal",
  "pa-IN": "pan",
  "od-IN": "ori",
  "ur-IN": "urd",
  "sa-IN": "san",
  "as-IN": "asm",
  "ne-IN": "nep",
  "sd-IN": "snd",
  "ks-IN": "kas",
};

interface OpenLibraryDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  isbn?: string[];
  cover_i?: number;
  language?: string[];
  subject?: string[];
  ebook_access?: string;
  edition_key?: string[];
}

interface OpenLibrarySearchResponse {
  numFound?: number;
  docs?: OpenLibraryDoc[];
}

export function mapPageLightLangToOpenLibrary(lang?: string): string | null {
  if (!lang) return null;
  const code = resolveLanguageCode(lang);
  if (!code) return null;
  return OPEN_LIBRARY_LANG_MAP[code] ?? null;
}

export function normalizeOpenLibraryDoc(doc: OpenLibraryDoc): BookSearchResult {
  const key = doc.key || "/works/unknown";
  const sourceUrl = `https://openlibrary.org${key}`;
  let availability: CatalogAvailability = "UNKNOWN";
  if (doc.ebook_access === "public") {
    availability = "OPEN_ACCESS";
  } else if (
    doc.ebook_access === "borrowable" ||
    doc.ebook_access === "printdisabled"
  ) {
    availability = "BORROW_REQUIRED";
  } else if (doc.ebook_access === "no_ebook") {
    availability = "EXTERNAL_READING";
  }

  return {
    id: `ol:${key}`,
    source: "open-library",
    sourceLabel: "Open Library",
    title: doc.title?.trim() || "Untitled",
    authors: doc.author_name?.slice(0, 3) ?? ["Unknown author"],
    coverUrl:
      typeof doc.cover_i === "number" && Number.isFinite(doc.cover_i) && doc.cover_i > 0
        ? sanitizeCoverUrl(
            `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`,
            "https://covers.openlibrary.org"
          )
        : undefined,
    language: doc.language?.[0] ?? "eng",
    publicationYear: doc.first_publish_year,
    edition: doc.edition_key?.[0],
    isbn: doc.isbn?.[0],
    subjects: doc.subject?.slice(0, 4) ?? [],
    format:
      availability === "OPEN_ACCESS" || availability === "BORROW_REQUIRED"
        ? "Web Reader"
        : "Catalog Record",
    availability,
    readUrl:
      availability === "OPEN_ACCESS" || availability === "BORROW_REQUIRED"
        ? sourceUrl
        : undefined,
    sourceUrl,
    rightsNotice:
      availability === "BORROW_REQUIRED"
        ? "Borrowing required on Open Library. Respect Open Library lending terms."
        : "Metadata & reading links provided by Open Library. Check edition rights on source.",
    importable: false,
  };
}

export async function searchOpenLibrary(
  filters: CatalogSearchFilters,
  fetchImpl: typeof fetch = fetch
): Promise<BookSearchResult[]> {
  const params = new URLSearchParams();
  const qParts: string[] = [];
  if (filters.query.trim()) qParts.push(filters.query.trim());
  if (filters.subject?.trim()) qParts.push(filters.subject.trim());
  if (filters.year?.trim()) qParts.push(`first_publish_year:${filters.year.trim()}`);

  if (qParts.length > 0) params.set("q", qParts.join(" "));
  if (filters.title?.trim()) params.set("title", filters.title.trim());
  if (filters.author?.trim()) params.set("author", filters.author.trim());
  if (filters.isbn?.trim()) params.set("isbn", filters.isbn.trim());

  const olLang = mapPageLightLangToOpenLibrary(filters.language);
  if (olLang) params.set("language", olLang);

  params.set(
    "fields",
    "key,title,author_name,first_publish_year,isbn,cover_i,language,subject,ebook_access,edition_key"
  );
  params.set("limit", "8");
  params.set("page", String(Math.max(1, filters.page ?? 1)));

  const url = `https://openlibrary.org/search.json?${params.toString()}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);

  try {
    const response = await fetchImpl(url, {
      headers: { "User-Agent": PAGELIGHT_USER_AGENT },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error(`Open Library returned HTTP ${response.status}`);
    }
    const data = (await response.json()) as OpenLibrarySearchResponse;
    return (data.docs ?? []).map(normalizeOpenLibraryDoc);
  } finally {
    clearTimeout(timer);
  }
}
