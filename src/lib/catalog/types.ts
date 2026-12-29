export type CatalogSource = "open-library" | "gutenberg" | "wikisource";

export type CatalogAvailability =
  | "OPEN_ACCESS"
  | "PUBLIC_DOMAIN"
  | "BORROW_REQUIRED"
  | "EXTERNAL_READING"
  | "DOWNLOADABLE"
  | "UNKNOWN";

export interface BookSearchResult {
  id: string;
  source: CatalogSource;
  sourceLabel: string;
  title: string;
  authors: string[];
  description?: string;
  coverUrl?: string;
  language: string;
  publicationYear?: number;
  edition?: string;
  isbn?: string;
  subjects: string[];
  format: string;
  availability: CatalogAvailability;
  downloadUrl?: string;
  readUrl?: string;
  sourceUrl: string;
  license?: string;
  rightsNotice: string;
  importable: boolean;
}

export interface CatalogSearchFilters {
  query: string;
  author?: string;
  title?: string;
  subject?: string;
  language?: string;
  isbn?: string;
  year?: string;
  sources?: CatalogSource[];
  availability?: CatalogAvailability | "";
  format?: string;
  page?: number;
}

export interface ProviderStatus {
  source: CatalogSource;
  ok: boolean;
  count: number;
  error?: string;
}

export interface CatalogSearchResponse {
  results: BookSearchResult[];
  providerStatus: ProviderStatus[];
  page: number;
  hasMore: boolean;
}
