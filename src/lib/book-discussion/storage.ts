import {
  DISCUSSION_SESSIONS_STORE,
  getAllRecords,
  putRecord,
} from "@/lib/books/storage";
import type { DiscussionSession } from "./types";

export async function saveDiscussionSession(
  session: DiscussionSession,
  customIdb?: IDBFactory
): Promise<void> {
  await putRecord(DISCUSSION_SESSIONS_STORE, session, customIdb);
}

export async function listDiscussionSessions(
  bookId: string,
  customIdb?: IDBFactory
): Promise<DiscussionSession[]> {
  const all = await getAllRecords<DiscussionSession>(
    DISCUSSION_SESSIONS_STORE,
    customIdb
  );
  return all
    .filter((s) => s.bookId === bookId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
