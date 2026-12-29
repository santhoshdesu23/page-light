"use client";

import { BookOpen, Check, Clock, Plus, X } from "lucide-react";
import type { StoryItem } from "@/lib/discovery/types";

interface StoryPreviewProps {
  story: StoryItem;
  isInLibrary: boolean;
  onClose: () => void;
  onStartReading: (story: StoryItem) => void;
  onAddToLibrary: (story: StoryItem) => void;
}

export function StoryPreview({
  story,
  isInLibrary,
  onClose,
  onStartReading,
  onAddToLibrary,
}: StoryPreviewProps) {
  const paragraphs = story.content
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="story-preview-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-bg)] shadow-xl">
        <div
          className="flex items-start justify-between gap-4 border-b border-[var(--pl-border)] p-5"
          style={{ backgroundColor: story.coverSecondary }}
        >
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span
                className="rounded-full bg-[var(--pl-surface)] px-2.5 py-0.5"
                style={{ color: story.coverAccent }}
              >
                {story.genre}
              </span>
              <span className="inline-flex items-center gap-1 text-[var(--pl-muted)]">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {story.readingTimeMinutes} min read
              </span>
              <span className="text-[var(--pl-muted)]">· {story.difficulty}</span>
              <span className="text-[var(--pl-muted)]">· {story.mood}</span>
            </div>

            <h3
              id="story-preview-title"
              className="mt-2.5 text-xl font-bold text-[var(--pl-fg)]"
            >
              {story.title}
            </h3>
            <p className="mt-1 text-sm text-[var(--pl-muted)]">{story.description}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close story preview"
            className="rounded-lg bg-[var(--pl-surface)]/90 p-2 text-[var(--pl-fg)] hover:bg-[var(--pl-surface)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-[var(--pl-surface)] px-6 py-5">
          <div className="space-y-4 text-base leading-relaxed text-[var(--pl-fg)]">
            {paragraphs.map((para, idx) => (
              <p key={idx} className="whitespace-pre-wrap">
                {para}
              </p>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pl-border)] bg-[var(--pl-bg)] px-5 py-3.5">
          <button
            type="button"
            disabled={isInLibrary}
            onClick={() => onAddToLibrary(story)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-xs font-semibold cursor-pointer ${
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
                <span>Add to My Books</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onStartReading(story);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--pl-accent)] px-5 py-2 text-xs font-semibold text-white hover:bg-[var(--pl-accent-hover)] cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Start Reading</span>
          </button>
        </div>
      </div>
    </div>
  );
}
