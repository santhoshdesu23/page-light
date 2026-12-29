import {
  COACH_SESSIONS_STORE,
  VOCABULARY_STORE,
  deleteRecord,
  getAllRecords,
  putRecord,
} from "@/lib/books/storage";
import type { ReadingCoachSession, SavedVocabulary } from "./types";

export async function saveCoachSession(
  session: ReadingCoachSession,
  customIdb?: IDBFactory
): Promise<void> {
  await putRecord(COACH_SESSIONS_STORE, session, customIdb);
}

export async function listCoachSessions(
  bookId?: string,
  customIdb?: IDBFactory
): Promise<ReadingCoachSession[]> {
  const all = await getAllRecords<ReadingCoachSession>(
    COACH_SESSIONS_STORE,
    customIdb
  );
  const filtered = bookId ? all.filter((s) => s.bookId === bookId) : all;
  return filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveVocabularyWord(
  word: SavedVocabulary,
  customIdb?: IDBFactory
): Promise<void> {
  await putRecord(VOCABULARY_STORE, word, customIdb);
}

export async function listSavedVocabulary(
  bookId?: string,
  customIdb?: IDBFactory
): Promise<SavedVocabulary[]> {
  const all = await getAllRecords<SavedVocabulary>(VOCABULARY_STORE, customIdb);
  const filtered = bookId ? all.filter((v) => v.bookId === bookId) : all;
  return filtered.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

export async function deleteVocabularyWord(
  id: string,
  customIdb?: IDBFactory
): Promise<void> {
  await deleteRecord(VOCABULARY_STORE, id, customIdb);
}
