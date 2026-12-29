import { searchProjectGutenberg } from "./providers/gutenberg";
import { searchOpenLibrary } from "./providers/open-library";
import { searchWikisource } from "./providers/wikisource";
import type {
  BookSearchResult,
  CatalogSearchFilters,
  CatalogSearchResponse,
  CatalogSource,
  ProviderStatus,
} from "./types";

const DEFAULT_SOURCES: CatalogSource[] = [
  "open-library",
  "gutenberg",
  "wikisource",
];

export async function searchOpenCatalogs(
  filters: CatalogSearchFilters,
  fetchImpl: typeof fetch = fetch
): Promise<CatalogSearchResponse> {
  const sources =
    filters.sources && filters.sources.length > 0
      ? filters.sources
      : DEFAULT_SOURCES;
  const page = Math.max(1, filters.page ?? 1);

  const settled = await Promise.allSettled(
    sources.map(async (source) => {
      if (source === "open-library") {
        return {
          source,
          items: await searchOpenLibrary(filters, fetchImpl),
        };
      }
      if (source === "gutenberg") {
        return {
          source,
          items: await searchProjectGutenberg(filters, fetchImpl),
        };
      }
      return {
        source,
        items: await searchWikisource(filters, fetchImpl),
      };
    })
  );

  const providerStatus: ProviderStatus[] = [];
  let combined: BookSearchResult[] = [];

  for (let i = 0; i < settled.length; i++) {
    const source = sources[i];
    const outcome = settled[i];
    if (outcome.status === "fulfilled") {
      providerStatus.push({
        source,
        ok: true,
        count: outcome.value.items.length,
      });
      combined.push(...outcome.value.items);
    } else {
      providerStatus.push({
        source,
        ok: false,
        count: 0,
        error:
          outcome.reason instanceof Error
            ? outcome.reason.message
            : "Provider unavailable",
      });
    }
  }

  if (filters.availability) {
    combined = combined.filter(
      (item) => item.availability === filters.availability
    );
  }

  if (filters.format?.trim()) {
    const fmt = filters.format.trim().toLowerCase();
    combined = combined.filter((item) =>
      item.format.toLowerCase().includes(fmt)
    );
  }

  return {
    results: combined,
    providerStatus,
    page,
    hasMore: combined.length >= 8,
  };
}
