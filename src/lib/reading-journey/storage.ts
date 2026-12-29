import {
  READING_ACTIVITY_STORE,
  READING_META_STORE,
  getAllRecords,
  getRecord,
  putRecord,
} from "@/lib/books/storage";
import { DEFAULT_READING_GOAL } from "./tracker";
import type { ReadingActivity, ReadingGoal } from "./types";

export async function getReadingGoal(
  customIdb?: IDBFactory
): Promise<ReadingGoal> {
  const saved = await getRecord<ReadingGoal>(
    READING_META_STORE,
    "reading_goal",
    customIdb
  );
  return saved ?? { ...DEFAULT_READING_GOAL };
}

export async function saveReadingGoal(
  goal: ReadingGoal,
  customIdb?: IDBFactory
): Promise<void> {
  await putRecord(READING_META_STORE, goal, customIdb);
}

export async function getDailyActivity(
  dateKey: string,
  customIdb?: IDBFactory
): Promise<ReadingActivity | null> {
  return getRecord<ReadingActivity>(READING_ACTIVITY_STORE, dateKey, customIdb);
}

export async function saveDailyActivity(
  activity: ReadingActivity,
  customIdb?: IDBFactory
): Promise<void> {
  await putRecord(READING_ACTIVITY_STORE, activity, customIdb);
}

export async function listAllReadingActivity(
  customIdb?: IDBFactory
): Promise<ReadingActivity[]> {
  const items = await getAllRecords<ReadingActivity>(
    READING_ACTIVITY_STORE,
    customIdb
  );
  return items.sort((a, b) => b.date.localeCompare(a.date));
}
