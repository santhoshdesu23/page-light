import type { PageLightLanguageCode } from "@/lib/i18n/types";

export type AdaptiveReadingMode = "simple" | "standard" | "deep";

export interface AdaptiveReadingCache {
  cacheKey: string;
  bookId: string;
  pageNumber: number;
  mode: Exclude<AdaptiveReadingMode, "standard">;
  sourceHash: string;
  languageCode: PageLightLanguageCode;
  adaptedText: string;
  updatedAt: string;
}
