import { resolveLanguageCode } from "@/lib/i18n/languages";
import { PAGELIGHT_USER_AGENT } from "../rights";
import type { BookSearchResult, CatalogSearchFilters } from "../types";

const WIKISOURCE_SUBDOMAIN_MAP: Record<string, string> = {
  "en-IN": "en",
  "hi-IN": "hi",
  "te-IN": "te",
  "ta-IN": "ta",
  "bn-IN": "bn",
  "mr-IN": "mr",
  "gu-IN": "gu",
  "kn-IN": "kn",
  "ml-IN": "ml",
  "pa-IN": "pa",
  "od-IN": "or",
  "sa-IN": "sa",
  "as-IN": "as",
  "ur-IN": "ur",
};

interface WikisourceSearchItem {
  pageid: number;
  title: string;
  snippet?: string;
}

interface WikisourceApiResponse {
  query?: {
    search?: WikisourceSearchItem[];
  };
}

function stripHtmlTags(html: string): string {
  return html.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
}

export function resolveWikisourceSubdomain(lang?: string): string {
  if (!lang) return "en";
  const code = resolveLanguageCode(lang);
  if (!code) return "en";
  return WIKISOURCE_SUBDOMAIN_MAP[code] ?? "en";
}

export async function searchWikisource(
  filters: CatalogSearchFilters,
  fetchImpl: typeof fetch = fetch
): Promise<BookSearchResult[]> {
  const parts = [
    filters.query.trim(),
    filters.title?.trim(),
    filters.author?.trim(),
    filters.subject?.trim(),
  ].filter(Boolean);
  const searchQuery = parts.join(" ").trim();
  if (!searchQuery) return [];

  const subdomain = resolveWikisourceSubdomain(filters.language);
  const params = new URLSearchParams({
    action: "query",
    list: "search",
    srsearch: searchQuery,
    srlimit: "6",
    format: "json",
  });

  const apiUrl = `https://${subdomain}.wikisource.org/w/api.php?${params.toString()}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);

  try {
    const response = await fetchImpl(apiUrl, {
      headers: { "User-Agent": PAGELIGHT_USER_AGENT },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error(`Wikisource returned HTTP ${response.status}`);
    }
    const data = (await response.json()) as WikisourceApiResponse;
    const items = data.query?.search ?? [];

    return items.map((item) => {
      const encodedTitle = encodeURIComponent(item.title.replace(/ /g, "_"));
      const pageUrl = `https://${subdomain}.wikisource.org/wiki/${encodedTitle}`;
      const extractApiUrl = `https://${subdomain}.wikisource.org/w/api.php?action=query&prop=extracts&explaintext=1&pageids=${item.pageid}&format=json`;
      return {
        id: `ws:${subdomain}:${item.pageid}`,
        source: "wikisource",
        sourceLabel: `Wikisource (${subdomain})`,
        title: item.title,
        authors: ["Wikisource Contributors"],
        description: item.snippet ? stripHtmlTags(item.snippet) : undefined,
        language: subdomain,
        subjects: [],
        format: "Wiki Text",
        availability: "OPEN_ACCESS",
        downloadUrl: extractApiUrl,
        readUrl: pageUrl,
        sourceUrl: pageUrl,
        license: "CC BY-SA 4.0 / Public Domain (varies by work)",
        rightsNotice:
          "Attribution required per Wikisource. Verify specific work license on the source page.",
        importable: true,
      };
    });
  } finally {
    clearTimeout(timer);
  }
}
