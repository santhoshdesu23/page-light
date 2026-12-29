import type {
  DiscoveryInterest,
  ReadingTimeBucket,
  StoryFilterState,
  StoryItem,
} from "./types";

export const INTEREST_STORAGE_KEY = "pagelight:discovery-interests:v1";

export const ALL_DISCOVERY_INTERESTS: readonly DiscoveryInterest[] = [
  "Mystery",
  "Adventure",
  "Technology",
  "Fantasy",
  "Motivation",
  "Life Stories",
  "Science",
];

const VALID_INTEREST_SET = new Set<DiscoveryInterest>(ALL_DISCOVERY_INTERESTS);

export function loadDiscoveryInterests(): DiscoveryInterest[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(INTEREST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is DiscoveryInterest =>
      VALID_INTEREST_SET.has(item as DiscoveryInterest)
    );
  } catch {
    return [];
  }
}

export function saveDiscoveryInterests(interests: DiscoveryInterest[]): void {
  if (typeof window === "undefined") return;
  try {
    const unique = Array.from(new Set(interests)).filter((item) =>
      VALID_INTEREST_SET.has(item)
    );
    window.localStorage.setItem(INTEREST_STORAGE_KEY, JSON.stringify(unique));
  } catch {
    // Ignore localStorage quota/privacy errors
  }
}

export function matchesReadingTimeBucket(
  minutes: number,
  bucket: ReadingTimeBucket
): boolean {
  switch (bucket) {
    case "under-5":
      return minutes < 5;
    case "5-10":
      return minutes >= 5 && minutes <= 10;
    case "10-15":
      return minutes > 10 && minutes <= 15;
    case "longer":
      return minutes > 15;
    case "all":
    default:
      return true;
  }
}

export function filterStories(
  stories: readonly StoryItem[],
  filters: StoryFilterState
): StoryItem[] {
  const query = filters.search.trim().toLowerCase();

  return stories.filter((story) => {
    if (query) {
      const haystack = [
        story.title,
        story.description,
        story.genre,
        ...story.tags,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    if (filters.genre !== "all" && story.genre !== filters.genre) {
      return false;
    }

    if (filters.mood !== "all" && story.mood !== filters.mood) {
      return false;
    }

    if (!matchesReadingTimeBucket(story.readingTimeMinutes, filters.readingTime)) {
      return false;
    }

    if (
      filters.difficulty !== "all" &&
      story.difficulty !== filters.difficulty
    ) {
      return false;
    }

    return true;
  });
}

export function rankStoriesByInterests(
  stories: readonly StoryItem[],
  selectedInterests: readonly DiscoveryInterest[]
): StoryItem[] {
  if (selectedInterests.length === 0) {
    return [...stories];
  }

  const interestSet = new Set(selectedInterests);

  return [...stories]
    .map((story, originalIndex) => {
      let score = 0;
      for (const interest of story.interests) {
        if (interestSet.has(interest)) {
          score += 3;
        }
      }
      if (interestSet.has(story.genre as DiscoveryInterest)) {
        score += 2;
      }
      for (const tag of story.tags) {
        if (
          selectedInterests.some((i) =>
            tag.toLowerCase().includes(i.toLowerCase())
          )
        ) {
          score += 1;
        }
      }
      return { story, score, originalIndex };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.originalIndex - b.originalIndex;
    })
    .map((item) => item.story);
}
