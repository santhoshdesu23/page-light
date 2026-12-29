import { STORY_WORLD_STORE, getRecord, putRecord } from "@/lib/books/storage";
import type { PageLightLanguageCode } from "@/lib/i18n/types";
import type { StoryWorldRecord } from "./types";

export function createEmptyStoryWorld(
  bookId: string,
  languageCode: PageLightLanguageCode = "en-IN"
): StoryWorldRecord {
  return {
    bookId,
    languageCode,
    characters: [],
    relationships: [],
    events: [],
    places: [],
    extractedPages: [],
    updatedAt: new Date().toISOString(),
  };
}

export async function getStoryWorld(
  bookId: string,
  customIdb?: IDBFactory
): Promise<StoryWorldRecord | null> {
  return getRecord<StoryWorldRecord>(STORY_WORLD_STORE, bookId, customIdb);
}

export async function saveStoryWorld(
  record: StoryWorldRecord,
  customIdb?: IDBFactory
): Promise<void> {
  await putRecord(STORY_WORLD_STORE, record, customIdb);
}
