"use client";

import { useEffect, useState } from "react";
import { Compass } from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import type { BookDocument } from "@/lib/books/types";
import {
  filterStories,
  loadDiscoveryInterests,
  rankStoriesByInterests,
  saveDiscoveryInterests,
} from "@/lib/discovery/recommendations";
import { CURATED_STORIES } from "@/lib/discovery/stories";
import { findExistingStoryBook } from "@/lib/discovery/story-to-book";
import type {
  DiscoveryInterest,
  StoryFilterState,
  StoryGenre,
  StoryItem,
} from "@/lib/discovery/types";
import { InterestSelector } from "./InterestSelector";
import { StoryCard } from "./StoryCard";
import { StoryFilters } from "./StoryFilters";
import { StoryPreview } from "./StoryPreview";

interface ExploreStoriesProps {
  books: BookDocument[];
  wishlistStoryIds?: string[];
  onAddStoryToLibrary: (story: StoryItem) => void;
  onAddStoryToWishlist?: (story: StoryItem) => void;
  onReadStory: (story: StoryItem) => void;
}

const DEFAULT_FILTERS: StoryFilterState = {
  search: "",
  genre: "all",
  mood: "all",
  readingTime: "all",
  difficulty: "all",
};

const EDITORIAL_GENRES: StoryGenre[] = [
  "Mystery",
  "Science Fiction",
  "Fantasy",
  "Adventure",
  "Slice of Life",
  "Inspirational",
  "Technology",
  "Personal Growth",
];

export function ExploreStories({
  books,
  wishlistStoryIds = [],
  onAddStoryToLibrary,
  onAddStoryToWishlist,
  onReadStory,
}: ExploreStoriesProps) {
  const { dict } = useI18n();
  const [selectedInterests, setSelectedInterests] = useState<
    DiscoveryInterest[]
  >([]);
  const [filters, setFilters] = useState<StoryFilterState>(DEFAULT_FILTERS);
  const [previewStory, setPreviewStory] = useState<StoryItem | null>(null);

  useEffect(() => {
    const saved = loadDiscoveryInterests();
    if (saved.length > 0) {
      queueMicrotask(() => {
        setSelectedInterests(saved);
      });
    }
  }, []);

  function handleToggleInterest(interest: DiscoveryInterest) {
    setSelectedInterests((prev) => {
      const next = prev.includes(interest)
        ? prev.filter((item) => item !== interest)
        : [...prev, interest];
      saveDiscoveryInterests(next);
      return next;
    });
  }

  function handleClearInterests() {
    setSelectedInterests([]);
    saveDiscoveryInterests([]);
  }

  const rankedStories = rankStoriesByInterests(
    CURATED_STORIES,
    selectedInterests
  );
  const recommendedStories = rankedStories.slice(0, 3);
  const quickReads = CURATED_STORIES.filter((s) => s.readingTimeMinutes <= 5);
  const filteredStories = filterStories(rankedStories, filters);

  return (
    <section
      id="explore-stories"
      aria-labelledby="explore-stories-heading"
      className="mx-auto w-full max-w-5xl px-4 pb-12 sm:px-6"
    >
      <div className="space-y-6 rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-5 shadow-xs sm:p-8">
        <div className="border-b border-[var(--pl-border)] pb-4">
          <div className="flex items-center gap-2">
            <Compass className="h-5 w-5 text-[var(--pl-accent)]" aria-hidden="true" />
            <h2
              id="explore-stories-heading"
              className="text-2xl font-bold tracking-tight text-[var(--pl-fg)]"
            >
              {dict.explore.title}
            </h2>
          </div>
          <p className="mt-1 text-sm text-[var(--pl-muted)]">
            {dict.explore.subtitle}
          </p>
        </div>

        <InterestSelector
          selectedInterests={selectedInterests}
          onToggleInterest={handleToggleInterest}
          onClearInterests={handleClearInterests}
        />

        <div>
          <h3 className="text-base font-bold text-[var(--pl-fg)]">
            {dict.explore.recommendedForYou}
          </h3>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recommendedStories.map((story) => (
              <StoryCard
                key={`rec-${story.id}`}
                story={story}
                isInLibrary={Boolean(findExistingStoryBook(books, story.id))}
                isInWishlist={wishlistStoryIds.includes(story.id)}
                onPreview={setPreviewStory}
                onReadStory={onReadStory}
                onAddToLibrary={onAddStoryToLibrary}
                onAddToWishlist={onAddStoryToWishlist}
              />
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-base font-bold text-[var(--pl-fg)]">Popular Genres</h3>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setFilters({ ...filters, genre: "all" })}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                filters.genre === "all"
                  ? "bg-[var(--pl-accent)] text-[var(--pl-accent-fg)]"
                  : "border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)]"
              }`}
            >
              All Genres
            </button>
            {EDITORIAL_GENRES.map((genre) => (
              <button
                key={genre}
                type="button"
                onClick={() => setFilters({ ...filters, genre })}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  filters.genre === genre
                    ? "bg-[var(--pl-accent)] text-[var(--pl-accent-fg)]"
                    : "border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)]"
                }`}
              >
                {genre}
              </button>
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-base font-bold text-[var(--pl-fg)]">Quick Reads</h3>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {quickReads.map((story) => (
              <StoryCard
                key={`quick-${story.id}`}
                story={story}
                isInLibrary={Boolean(findExistingStoryBook(books, story.id))}
                isInWishlist={wishlistStoryIds.includes(story.id)}
                onPreview={setPreviewStory}
                onReadStory={onReadStory}
                onAddToLibrary={onAddStoryToLibrary}
                onAddToWishlist={onAddStoryToWishlist}
              />
            ))}
          </div>
        </div>

        <div className="space-y-4 border-t border-[var(--pl-border)] pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[var(--pl-fg)]">
              Explore All Stories
            </h3>
            <span className="text-xs text-[var(--pl-muted)]">
              Showing {filteredStories.length} of {CURATED_STORIES.length}{" "}
              stories
            </span>
          </div>

          <StoryFilters
            filters={filters}
            onChange={setFilters}
            onClear={() => setFilters(DEFAULT_FILTERS)}
          />

          {filteredStories.length === 0 ? (
            <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] px-6 py-10 text-center">
              <p className="text-sm font-semibold text-[var(--pl-fg)]">
                No stories match your current filters.
              </p>
              <p className="mt-1 text-xs text-[var(--pl-muted)]">
                Try clearing a filter or searching for another topic.
              </p>
              <button
                type="button"
                onClick={() => setFilters(DEFAULT_FILTERS)}
                className="mt-4 rounded-lg bg-[var(--pl-accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--pl-accent-hover)] cursor-pointer"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredStories.map((story) => (
                <StoryCard
                  key={story.id}
                  story={story}
                  isInLibrary={Boolean(findExistingStoryBook(books, story.id))}
                  isInWishlist={wishlistStoryIds.includes(story.id)}
                  onPreview={setPreviewStory}
                  onReadStory={onReadStory}
                  onAddToLibrary={onAddStoryToLibrary}
                  onAddToWishlist={onAddStoryToWishlist}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {previewStory && (
        <StoryPreview
          story={previewStory}
          isInLibrary={Boolean(findExistingStoryBook(books, previewStory.id))}
          onClose={() => setPreviewStory(null)}
          onStartReading={onReadStory}
          onAddToLibrary={onAddStoryToLibrary}
        />
      )}
    </section>
  );
}
