import { beforeEach, describe, expect, it } from "vitest";
import {
  filterStories,
  loadDiscoveryInterests,
  rankStoriesByInterests,
  saveDiscoveryInterests,
} from "@/lib/discovery/recommendations";
import { CURATED_STORIES } from "@/lib/discovery/stories";
import {
  convertStoryToBook,
  findExistingStoryBook,
} from "@/lib/discovery/story-to-book";

describe("curated story catalogue & filters", () => {
  it("contains at least 8 complete original stories across 8 genres", () => {
    expect(CURATED_STORIES.length).toBeGreaterThanOrEqual(8);
    const genres = new Set(CURATED_STORIES.map((s) => s.genre));
    expect(genres.size).toBeGreaterThanOrEqual(8);
    for (const story of CURATED_STORIES) {
      expect(story.content.length).toBeGreaterThan(400);
    }
  });

  it("filters by search, genre, mood, reading time, and difficulty together", () => {
    const mystery = filterStories(CURATED_STORIES, {
      search: "clock",
      genre: "Mystery",
      mood: "Curious",
      readingTime: "under-5",
      difficulty: "Easy",
    });
    expect(mystery).toHaveLength(1);
    expect(mystery[0].id).toBe("clockmakers-missing-chime");

    const empty = filterStories(CURATED_STORIES, {
      search: "nonexistent-topic-xyz",
      genre: "all",
      mood: "all",
      readingTime: "all",
      difficulty: "all",
    });
    expect(empty).toHaveLength(0);
  });
});

describe("interest-based ranking & persistence", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("ranks stories matching selected interests first and persists to localStorage", () => {
    saveDiscoveryInterests(["Technology", "Science"]);
    expect(loadDiscoveryInterests()).toEqual(["Technology", "Science"]);

    const ranked = rankStoriesByInterests(CURATED_STORIES, [
      "Technology",
      "Science",
    ]);
    expect(ranked[0].interests).toContain("Technology");
  });
});

describe("story-to-book conversion & duplicate prevention", () => {
  it("converts a story into a TXT BookDocument and detects duplicates", () => {
    const story = CURATED_STORIES[0];
    const book = convertStoryToBook(story);

    expect(book.id).toBe(`story-${story.id}`);
    expect(book.format).toBe("txt");
    expect(book.title).toBe(story.title);
    expect(book.totalPages).toBeGreaterThanOrEqual(1);
    expect(book.readingProgress.currentPage).toBe(1);
    expect(book.bookmarks).toEqual([]);

    expect(findExistingStoryBook([book], story.id)?.id).toBe(book.id);
    expect(findExistingStoryBook([], story.id)).toBeUndefined();
  });
});
