export type StoryGenre =
  | "Mystery"
  | "Science Fiction"
  | "Fantasy"
  | "Adventure"
  | "Slice of Life"
  | "Inspirational"
  | "Technology"
  | "Personal Growth";

export type StoryMood =
  | "Curious"
  | "Calm"
  | "Thrilling"
  | "Reflective"
  | "Uplifting";

export type StoryDifficulty = "Easy" | "Moderate" | "Challenging";

export type ReadingTimeBucket =
  | "all"
  | "under-5"
  | "5-10"
  | "10-15"
  | "longer";

export type DiscoveryInterest =
  | "Mystery"
  | "Adventure"
  | "Technology"
  | "Fantasy"
  | "Motivation"
  | "Life Stories"
  | "Science";

export interface StoryItem {
  id: string;
  title: string;
  description: string;
  genre: StoryGenre;
  mood: StoryMood;
  tags: string[];
  interests: DiscoveryInterest[];
  readingTimeMinutes: number;
  difficulty: StoryDifficulty;
  coverAccent: string;
  coverSecondary: string;
  content: string;
}

export interface StoryFilterState {
  search: string;
  genre: StoryGenre | "all";
  mood: StoryMood | "all";
  readingTime: ReadingTimeBucket;
  difficulty: StoryDifficulty | "all";
}
