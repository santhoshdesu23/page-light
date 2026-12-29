"use client";

import { RotateCcw, Search } from "lucide-react";
import type {
  ReadingTimeBucket,
  StoryDifficulty,
  StoryFilterState,
  StoryGenre,
  StoryMood,
} from "@/lib/discovery/types";

interface StoryFiltersProps {
  filters: StoryFilterState;
  onChange: (next: StoryFilterState) => void;
  onClear: () => void;
}

const GENRES: StoryGenre[] = [
  "Mystery",
  "Science Fiction",
  "Fantasy",
  "Adventure",
  "Slice of Life",
  "Inspirational",
  "Technology",
  "Personal Growth",
];

const MOODS: StoryMood[] = [
  "Curious",
  "Calm",
  "Thrilling",
  "Reflective",
  "Uplifting",
];

const DIFFICULTIES: StoryDifficulty[] = ["Easy", "Moderate", "Challenging"];

const READING_TIMES: Array<{ value: ReadingTimeBucket; label: string }> = [
  { value: "all", label: "Any length" },
  { value: "under-5", label: "Under 5 minutes" },
  { value: "5-10", label: "5–10 minutes" },
  { value: "10-15", label: "10–15 minutes" },
  { value: "longer", label: "Longer reads" },
];

export function StoryFilters({
  filters,
  onChange,
  onClear,
}: StoryFiltersProps) {
  const hasActiveFilters =
    filters.search.trim() !== "" ||
    filters.genre !== "all" ||
    filters.mood !== "all" ||
    filters.readingTime !== "all" ||
    filters.difficulty !== "all";

  return (
    <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="sm:col-span-2 lg:col-span-1">
          <label htmlFor="story-search-input" className="sr-only">
            Search stories
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--pl-muted)]"
              aria-hidden="true"
            />
            <input
              id="story-search-input"
              type="search"
              value={filters.search}
              onChange={(e) => onChange({ ...filters, search: e.target.value })}
              placeholder="Search title or topic..."
              className="w-full rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] py-2 pr-3 pl-9 text-xs text-[var(--pl-fg)] placeholder:text-[var(--pl-muted)] focus:border-[var(--pl-accent)] focus:bg-[var(--pl-surface)] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="story-genre-filter" className="sr-only">
            Filter by genre
          </label>
          <select
            id="story-genre-filter"
            value={filters.genre}
            onChange={(e) =>
              onChange({
                ...filters,
                genre: e.target.value as StoryGenre | "all",
              })
            }
            className="w-full rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3 py-2 text-xs font-medium text-[var(--pl-fg)]"
          >
            <option value="all">All genres</option>
            {GENRES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="story-mood-filter" className="sr-only">
            Filter by mood
          </label>
          <select
            id="story-mood-filter"
            value={filters.mood}
            onChange={(e) =>
              onChange({
                ...filters,
                mood: e.target.value as StoryMood | "all",
              })
            }
            className="w-full rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3 py-2 text-xs font-medium text-[var(--pl-fg)]"
          >
            <option value="all">All moods</option>
            {MOODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="story-time-filter" className="sr-only">
            Filter by reading time
          </label>
          <select
            id="story-time-filter"
            value={filters.readingTime}
            onChange={(e) =>
              onChange({
                ...filters,
                readingTime: e.target.value as ReadingTimeBucket,
              })
            }
            className="w-full rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3 py-2 text-xs font-medium text-[var(--pl-fg)]"
          >
            {READING_TIMES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="story-difficulty-filter" className="sr-only">
            Filter by difficulty
          </label>
          <select
            id="story-difficulty-filter"
            value={filters.difficulty}
            onChange={(e) =>
              onChange({
                ...filters,
                difficulty: e.target.value as StoryDifficulty | "all",
              })
            }
            className="w-full rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3 py-2 text-xs font-medium text-[var(--pl-fg)]"
          >
            <option value="all">All levels</option>
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onClear}
              aria-label="Clear Filters"
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-2.5 py-2 text-xs font-semibold text-[var(--pl-muted)] hover:bg-[var(--pl-surface-muted)] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Clear</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
