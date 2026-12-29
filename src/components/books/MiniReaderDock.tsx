"use client";

import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Pause,
  Play,
  Volume2,
  X,
} from "lucide-react";

interface MiniReaderDockProps {
  bookTitle: string;
  currentPage: number;
  totalPages: number;
  percentage: number;
  audioStatus: "idle" | "loading" | "playing" | "paused" | "error";
  onPrevPage: () => void;
  onNextPage: () => void;
  onToggleAudio: () => void;
  onExpand: () => void;
  onClose: () => void;
}

export function MiniReaderDock({
  bookTitle,
  currentPage,
  totalPages,
  percentage,
  audioStatus,
  onPrevPage,
  onNextPage,
  onToggleAudio,
  onExpand,
  onClose,
}: MiniReaderDockProps) {
  return (
    <div
      role="region"
      aria-label="Mini reader dock"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--pl-border)] bg-[var(--pl-surface)]/95 px-3 py-2.5 text-[var(--pl-fg)] shadow-lg backdrop-blur-sm sm:px-6"
    >
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-bold">{bookTitle}</p>
          <p className="text-[11px] text-[var(--pl-muted)]">
            Page {currentPage} of {totalPages} · {percentage}%
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage <= 1}
            aria-label="Previous page"
            onClick={onPrevPage}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label={audioStatus === "playing" ? "Pause audio" : "Play audio"}
            onClick={onToggleAudio}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--pl-accent)] text-[var(--pl-accent-fg)] cursor-pointer"
          >
            {audioStatus === "playing" ? (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            ) : audioStatus === "paused" ? (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            disabled={currentPage >= totalPages}
            aria-label="Next page"
            onClick={onNextPage}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label="Expand reader"
            onClick={onExpand}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-2.5 text-xs font-semibold cursor-pointer"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Expand</span>
          </button>

          <button
            type="button"
            aria-label="Close mini reader"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--pl-muted)] hover:bg-[var(--pl-surface-muted)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
