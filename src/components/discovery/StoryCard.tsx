"use client";

import { BookOpen, Check, Clock, Plus } from "lucide-react";
import type { StoryItem } from "@/lib/discovery/types";

interface StoryCardProps {
  story: StoryItem;
  isInLibrary: boolean;
  isInWishlist?: boolean;
  onPreview: (story: StoryItem) => void;
  onReadStory: (story: StoryItem) => void;
  onAddToLibrary: (story: StoryItem) => void;
  onAddToWishlist?: (story: StoryItem) => void;
}

export function StoryCard({
  story,
  isInLibrary,
  isInWishlist = false,
  onPreview,
  onReadStory,
  onAddToLibrary,
  onAddToWishlist,
}: StoryCardProps) {
  return (
    <article className="flex flex-col justify-between overflow-hidden rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] transition-colors hover:border-[var(--pl-border-strong)]">
      <div>
        <button
          type="button"
          onClick={() => onPreview(story)}
          aria-label={`Preview ${story.title}`}
          className="relative block h-28 w-full overflow-hidden text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] cursor-pointer"
          style={{
            backgroundColor: story.coverSecondary,
            borderBottom: "1px solid #E6E0D4",
          }}
        >
          <div
            className="absolute -right-6 -bottom-6 h-24 w-24 rounded-full opacity-20"
            style={{ backgroundColor: story.coverAccent }}
            aria-hidden="true"
          />
          <div
            className="absolute top-3 left-4 h-1.5 w-10 rounded-full"
            style={{ backgroundColor: story.coverAccent }}
            aria-hidden="true"
          />
          <div className="relative flex h-full flex-col justify-end p-4">
            <span
              className="inline-block w-fit rounded-full bg-[var(--pl-surface)]/90 px-2.5 py-0.5 text-[11px] font-semibold"
              style={{ color: story.coverAccent }}
            >
              {story.genre}
            </span>
          </div>
        </button>

        <div className="p-4">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[var(--pl-muted)]">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {story.readingTimeMinutes} min read
            </span>
            <span>·</span>
            <span>{story.difficulty}</span>
            <span>·</span>
            <span>{story.mood}</span>
          </div>

          <h4 className="mt-2 text-base font-bold leading-snug text-[var(--pl-fg)]">
            <button
              type="button"
              onClick={() => onPreview(story)}
              className="text-left hover:text-[var(--pl-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] cursor-pointer"
            >
              {story.title}
            </button>
          </h4>

          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--pl-muted)]">
            {story.description}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--pl-border)] px-4 py-3">
        <button
          type="button"
          onClick={() => onReadStory(story)}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--pl-accent)] px-3 py-2 text-xs font-semibold text-[var(--pl-accent-fg)] transition-colors hover:bg-[var(--pl-accent-hover)] cursor-pointer"
        >
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Read Story</span>
        </button>

        <button
          type="button"
          disabled={isInLibrary}
          onClick={() => onAddToLibrary(story)}
          aria-label={
            isInLibrary
              ? `${story.title} is in My Books`
              : `Add ${story.title} to My Books`
          }
          className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            isInLibrary
              ? "border-[var(--pl-border-strong)] bg-[var(--pl-accent-soft)] text-[var(--pl-accent)] cursor-default"
              : "border-[var(--pl-border-strong)] bg-[var(--pl-surface)] text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)]"
          }`}
        >
          {isInLibrary ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>In My Books</span>
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add</span>
            </>
          )}
        </button>

        {onAddToWishlist && (
          <button
            type="button"
            disabled={isInWishlist}
            onClick={() => onAddToWishlist(story)}
            aria-label={
              isInWishlist
                ? `${story.title} is in Wishlist`
                : `Save ${story.title} to Wishlist`
            }
            className={`inline-flex items-center justify-center rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              isInWishlist
                ? "border-[var(--pl-border-strong)] bg-[var(--pl-accent-soft)] text-[var(--pl-accent)] cursor-default"
                : "border-[var(--pl-border-strong)] bg-[var(--pl-surface)] text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)]"
            }`}
          >
            {isInWishlist ? "Wishlisted" : "Wishlist"}
          </button>
        )}
      </div>
    </article>
  );
}
