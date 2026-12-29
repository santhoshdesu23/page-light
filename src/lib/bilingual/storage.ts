import {
  BILINGUAL_CACHE_STORE,
  getRecord,
  putRecord,
} from "@/lib/books/storage";
import type { PageLightLanguageCode } from "@/lib/i18n/types";
import type { BilingualTranslationCache } from "./types";

export function buildBilingualCacheKey(params: {
  bookId: string;
  sectionId: string;
  sourceHash: string;
  sourceLanguage: PageLightLanguageCode;
  targetLanguage: PageLightLanguageCode;
}): string {
  return `${params.bookId}:${params.sectionId}:${params.sourceHash}:${params.sourceLanguage}:${params.targetLanguage}`;
}

export async function getBilingualTranslation(
  cacheKey: string,
  customIdb?: IDBFactory
): Promise<BilingualTranslationCache | null> {
  return getRecord<BilingualTranslationCache>(
    BILINGUAL_CACHE_STORE,
    cacheKey,
    customIdb
  );
}

export async function saveBilingualTranslation(
  entry: BilingualTranslationCache,
  customIdb?: IDBFactory
): Promise<void> {
  await putRecord(BILINGUAL_CACHE_STORE, entry, customIdb);
}
