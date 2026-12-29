import {
  ADAPTIVE_CACHE_STORE,
  getRecord,
  putRecord,
} from "@/lib/books/storage";
import type { PageLightLanguageCode } from "@/lib/i18n/types";
import type { AdaptiveReadingCache, AdaptiveReadingMode } from "./types";

const DEFAULT_ADAPTIVE_MODE_KEY = "pagelight:default-adaptive-mode:v1";

export function buildAdaptiveCacheKey(params: {
  bookId: string;
  pageNumber: number;
  mode: Exclude<AdaptiveReadingMode, "standard">;
  sourceHash: string;
  languageCode: PageLightLanguageCode;
}): string {
  return `${params.bookId}:${params.pageNumber}:${params.mode}:${params.sourceHash}:${params.languageCode}`;
}

export async function getAdaptiveReadingCache(
  cacheKey: string,
  customIdb?: IDBFactory
): Promise<AdaptiveReadingCache | null> {
  return getRecord<AdaptiveReadingCache>(
    ADAPTIVE_CACHE_STORE,
    cacheKey,
    customIdb
  );
}

export async function saveAdaptiveReadingCache(
  entry: AdaptiveReadingCache,
  customIdb?: IDBFactory
): Promise<void> {
  await putRecord(ADAPTIVE_CACHE_STORE, entry, customIdb);
}

export function loadDefaultAdaptiveMode(): AdaptiveReadingMode {
  if (typeof window === "undefined") return "standard";
  try {
    const val = window.localStorage.getItem(DEFAULT_ADAPTIVE_MODE_KEY);
    if (val === "simple" || val === "standard" || val === "deep") {
      return val;
    }
    return "standard";
  } catch {
    return "standard";
  }
}

export function saveDefaultAdaptiveMode(mode: AdaptiveReadingMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DEFAULT_ADAPTIVE_MODE_KEY, mode);
  } catch {
    // ignore storage errors
  }
}
