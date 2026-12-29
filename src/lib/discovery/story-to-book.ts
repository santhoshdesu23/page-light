import { createInitialProgress } from "@/lib/books/progress";
import { extractTxtPages } from "@/lib/books/txt-extractor";
import type { BookDocument } from "@/lib/books/types";
import type { StoryItem } from "./types";

export function getStoryBookId(storyId: string): string {
  return `story-${storyId}`;
}

export function findExistingStoryBook(
  books: readonly BookDocument[],
  storyId: string
): BookDocument | undefined {
  const targetId = getStoryBookId(storyId);
  return books.find((book) => book.id === targetId);
}

export function convertStoryToBook(
  story: StoryItem,
  now = new Date().toISOString()
): BookDocument {
  const pages = extractTxtPages(story.content, 1200);
  const fileSize = new TextEncoder().encode(story.content).byteLength;

  return {
    id: getStoryBookId(story.id),
    title: story.title,
    originalFileName: `${story.id}.txt`,
    format: "txt",
    fileSize,
    importedAt: now,
    updatedAt: now,
    totalPages: pages.length,
    pages,
    readingProgress: createInitialProgress(pages.length, now),
    bookmarks: [],
  };
}
