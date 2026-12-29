import type { AdaptiveReadingMode } from "@/lib/adaptive-reading/types";
import type { ReadingTheme } from "@/lib/books/types";

export interface GuestProfile {
  displayName: string;
  initials: string;
  favoriteGenres: string[];
  updatedAt: string;
}

export interface UserProfilePreferences {
  interfaceLanguage: string;
  readingLanguage: string;
  voiceLanguage: string;
  narrationLanguage: string;
  adaptiveMode: AdaptiveReadingMode | string;
  dailyPageGoal: number;
  theme: ReadingTheme;
}

export interface UserProfileDoc {
  userId: string;
  displayName: string;
  bio: string;
  avatarPreset: string;
  favoriteGenres: string[];
  preferences: UserProfilePreferences;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserProfileDTO {
  userId: string;
  displayName: string;
  bio: string;
  avatarPreset: string;
  favoriteGenres: string[];
  preferences: UserProfilePreferences;
  createdAt: string;
  updatedAt: string;
}

export const AVATAR_PRESETS = [
  "forest",
  "sepia",
  "amber",
  "indigo",
  "plum",
  "slate",
] as const;

export const PROFILE_GENRE_OPTIONS = [
  "Mystery",
  "Fantasy",
  "Adventure",
  "Science Fiction",
  "Technology",
  "History",
  "Romance",
  "Personal Growth",
  "Motivation",
  "Educational",
  "Inspirational",
] as const;

export const DEFAULT_USER_PROFILE_PREFERENCES: UserProfilePreferences = {
  interfaceLanguage: "en-IN",
  readingLanguage: "en-IN",
  voiceLanguage: "auto",
  narrationLanguage: "en-IN",
  adaptiveMode: "standard",
  dailyPageGoal: 10,
  theme: "paper",
};
