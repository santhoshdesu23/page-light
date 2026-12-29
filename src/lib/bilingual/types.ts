import type { PageLightLanguageCode } from "@/lib/i18n/types";

export type BilingualViewMode = "original" | "bilingual" | "translated";

export interface BilingualTranslationCache {
  cacheKey: string;
  bookId: string;
  sectionId: string;
  sourceHash: string;
  sourceLanguage: PageLightLanguageCode;
  targetLanguage: PageLightLanguageCode;
  translatedText: string;
  updatedAt: string;
}
