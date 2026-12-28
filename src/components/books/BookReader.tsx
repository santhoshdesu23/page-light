"use client";

import { useRef, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Sparkles,
  Volume2,
} from "lucide-react";
import { AudioNarrationBar } from "@/components/voice/AudioNarrationBar";
import { createEmptyMemory } from "@/lib/memory/history";
import type { BookMemory } from "@/lib/memory/types";
import { MAX_PASSAGE_LENGTH } from "@/lib/validation/reading-assistant";
import type {
  BookDocument,
  LineSpacing,
  ReadingPreferences,
  ReadingTheme,
} from "@/lib/books/types";
import type { VoiceLanguageCode } from "@/lib/voice/types";
import { useAudioPlayback } from "@/lib/voice/useAudioPlayback";
import { getSpeakersForLanguage } from "@/lib/voice/voice-config";
import { BookCompanionPanel } from "./BookCompanionPanel";
import { BookmarkList } from "./BookmarkList";
import { ReadingSettings } from "./ReadingSettings";

interface BookReaderProps {
  book: BookDocument;
  memory?: BookMemory;
  preferences: ReadingPreferences;
  onPreferencesChange: (next: ReadingPreferences) => void;
  onPageChange: (nextPage: number) => void;
  onToggleBookmark: (pageNumber: number) => void;
  onRemoveBookmark: (bookmarkId: string) => void;
  onToggleMarkAsRead?: (pageNumber: number) => void;
  onUpdateMemory?: (next: BookMemory) => void;
  onAskAI: (selectedPassage: string) => void;
  onClose: () => void;
}

const THEME_STYLES: Record<
  ReadingTheme,
  { container: string; prose: string; muted: string; border: string }
> = {
  paper: {
    container: "bg-[#FFFFFF] text-[#1E1B18]",
    prose: "text-[#1E1B18]",
    muted: "text-[#575049]",
    border: "border-[#E6E0D4]",
  },
  sepia: {
    container: "bg-[#F4ECD8] text-[#3B2F23]",
    prose: "text-[#3B2F23]",
    muted: "text-[#6E5C49]",
    border: "border-[#DFD2B5]",
  },
  dark: {
    container: "bg-[#18181B] text-[#F4F4F5]",
    prose: "text-[#F4F4F5]",
    muted: "text-[#A1A1AA]",
    border: "border-[#27272A]",
  },
  "high-contrast": {
    container: "bg-[#000000] text-[#FFFFFF]",
    prose: "text-[#FFFFFF]",
    muted: "text-[#E4E4E7]",
    border: "border-[#FFFFFF]",
  },
};

const LINE_HEIGHT_MAP: Record<LineSpacing, number> = {
  compact: 1.45,
  comfortable: 1.75,
  relaxed: 2.05,
};

export function BookReader({
  book,
  memory,
  preferences,
  onPreferencesChange,
  onPageChange,
  onToggleBookmark,
  onRemoveBookmark,
  onToggleMarkAsRead,
  onUpdateMemory,
  onAskAI,
  onClose,
}: BookReaderProps) {
  const readerContentRef = useRef<HTMLDivElement | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showBookmarks, setShowBookmarks] = useState(false);
  const [showCompanion, setShowCompanion] = useState(true);
  const [selectedPassage, setSelectedPassage] = useState("");
  const [selectionNotice, setSelectionNotice] = useState<string | null>(null);
  const [bookmarkFeedback, setBookmarkFeedback] = useState<string | null>(null);
  const [voiceLang, setVoiceLang] = useState<VoiceLanguageCode>("en-IN");
  const [speakerId, setSpeakerId] = useState<string>(
    () => getSpeakersForLanguage("en-IN")[0]?.id ?? "aparna_en_companion"
  );
  const [pace, setPace] = useState<number>(1.0);
  const {
    state: audioState,
    startNarration,
    pause: pauseAudio,
    resume: resumeAudio,
    stop: stopAudio,
    replay: replayAudio,
  } = useAudioPlayback();

  const effectiveMemory = memory ?? createEmptyMemory(book.id);
  const currentPage = book.readingProgress.currentPage;
  const pageData =
    book.pages.find((p) => p.pageNumber === currentPage) ?? book.pages[0];
  const unitLabel = book.format === "pdf" ? "Page" : "Section";
  const isBookmarked = book.bookmarks.some(
    (item) => item.pageNumber === currentPage
  );
  const isMarkedAsRead = Boolean(
    effectiveMemory.pageVisits[currentPage]?.markedAsRead
  );
  const themeStyle = THEME_STYLES[preferences.theme];

  function captureSelectionFromReader() {
    const container = readerContentRef.current;
    const selection = window.getSelection();
    if (!container || !selection || selection.rangeCount === 0) {
      return;
    }

    const range = selection.getRangeAt(0);
    if (!container.contains(range.commonAncestorContainer)) {
      return;
    }

    const text = selection.toString().trim();
    if (!text) {
      setSelectedPassage("");
      setSelectionNotice(null);
      return;
    }

    if (text.length > MAX_PASSAGE_LENGTH) {
      setSelectedPassage("");
      setSelectionNotice(
        `Selected text is ${text.length.toLocaleString()} characters. Please select ${MAX_PASSAGE_LENGTH.toLocaleString()} characters or fewer.`
      );
      return;
    }

    setSelectionNotice(null);
    setSelectedPassage(text);
  }

  function navigateToPage(nextPage: number) {
    stopAudio();
    setSelectedPassage("");
    setSelectionNotice(null);
    onPageChange(nextPage);
  }

  function handleNarrate(text: string, label: string, lang?: VoiceLanguageCode) {
    const targetLang = lang ?? voiceLang;
    const targetSpeaker =
      targetLang === voiceLang
        ? speakerId
        : getSpeakersForLanguage(targetLang)[0]?.id;
    void startNarration({
      text,
      label,
      languageCode: targetLang,
      speaker: targetSpeaker,
      pace,
    });
  }

  function handleAskClick() {
    const trimmed = selectedPassage.trim();
    if (!trimmed) {
      setSelectionNotice(
        "Select a paragraph or sentence inside the book page first."
      );
      return;
    }
    if (trimmed.length > MAX_PASSAGE_LENGTH) {
      setSelectionNotice(
        `Selected text exceeds the ${MAX_PASSAGE_LENGTH.toLocaleString()}-character limit.`
      );
      return;
    }
    onAskAI(trimmed);
  }

  function handleBookmarkButton() {
    onToggleBookmark(currentPage);
    setBookmarkFeedback(
      isBookmarked
        ? `Removed bookmark for ${unitLabel} ${currentPage}`
        : `Bookmarked ${unitLabel} ${currentPage}`
    );
    window.setTimeout(() => {
      setBookmarkFeedback(null);
    }, 2500);
  }

  const paragraphs = (pageData?.content ?? "")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <section
      aria-labelledby="reader-book-title"
      className="mx-auto w-full max-w-5xl px-4 pb-10 sm:px-6"
    >
      <div className="rounded-2xl border border-[#E6E0D4] bg-white p-4 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E0D4] pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                stopAudio();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D0C1] bg-[#FAF8F4] px-3 py-2 text-xs font-semibold text-[#1E1B18] transition-colors hover:bg-[#F3EFE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to My Books</span>
            </button>

            <div className="min-w-0">
              <h2
                id="reader-book-title"
                className="truncate text-base font-bold text-[#1E1B18] sm:text-lg"
              >
                {book.title}
              </h2>
              <p className="text-xs text-[#575049]">
                {unitLabel} {currentPage} of {book.totalPages} ·{" "}
                {book.readingProgress.percentage}% read
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onToggleMarkAsRead && (
              <button
                type="button"
                onClick={() => onToggleMarkAsRead(currentPage)}
                aria-pressed={isMarkedAsRead}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  isMarkedAsRead
                    ? "border-[#2B5B4E] bg-[#E8F2EE] text-[#2B5B4E]"
                    : "border-[#D8D0C1] bg-white text-[#1E1B18] hover:bg-[#F3EFE6]"
                }`}
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>{isMarkedAsRead ? "Read" : "Mark as read"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleBookmarkButton}
              aria-pressed={isBookmarked}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] cursor-pointer ${
                isBookmarked
                  ? "border-[#2B5B4E] bg-[#E8F2EE] text-[#2B5B4E]"
                  : "border-[#D8D0C1] bg-white text-[#1E1B18] hover:bg-[#F3EFE6]"
              }`}
            >
              <Bookmark
                className={`h-4 w-4 ${isBookmarked ? "fill-[#2B5B4E]" : ""}`}
                aria-hidden="true"
              />
              <span>{isBookmarked ? "Bookmarked" : "Bookmark"}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowBookmarks((prev) => !prev)}
              aria-expanded={showBookmarks}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D0C1] bg-white px-3 py-2 text-xs font-semibold text-[#1E1B18] hover:bg-[#F3EFE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] cursor-pointer"
            >
              <span>Bookmarks ({book.bookmarks.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              aria-expanded={showSettings}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D0C1] bg-white px-3 py-2 text-xs font-semibold text-[#1E1B18] hover:bg-[#F3EFE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] cursor-pointer"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>Reading Settings</span>
            </button>

            {onUpdateMemory && (
              <button
                type="button"
                onClick={() => setShowCompanion((prev) => !prev)}
                aria-expanded={showCompanion}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  showCompanion
                    ? "border-[#2B5B4E] bg-[#2B5B4E] text-white"
                    : "border-[#D8D0C1] bg-white text-[#1E1B18] hover:bg-[#F3EFE6]"
                }`}
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Book Companion</span>
              </button>
            )}
          </div>
        </div>

        {bookmarkFeedback && (
          <p
            role="status"
            className="mt-3 rounded-lg bg-[#EEF7F2] px-3 py-2 text-xs font-medium text-[#2B5B4E]"
          >
            {bookmarkFeedback}
          </p>
        )}

        {showSettings && (
          <div className="mt-4">
            <ReadingSettings
              preferences={preferences}
              onChange={onPreferencesChange}
            />
          </div>
        )}

        {showBookmarks && (
          <div className="mt-4">
            <BookmarkList
              bookmarks={book.bookmarks}
              format={book.format}
              currentPage={currentPage}
              onSelectPage={(page) => {
                navigateToPage(page);
                setShowBookmarks(false);
              }}
              onRemoveBookmark={onRemoveBookmark}
            />
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6E0D4] bg-[#FAF8F4] px-4 py-2.5">
          <p className="text-xs text-[#575049]">
            {selectedPassage
              ? `Selected ${selectedPassage.length.toLocaleString()} characters from this ${unitLabel.toLowerCase()}.`
              : "Highlight any difficult paragraph below to ask PageLight AI."}
          </p>

          <div className="flex items-center gap-2">
            {selectedPassage && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    handleNarrate(selectedPassage, "Selected passage")
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D0C1] bg-white px-3 py-2 text-xs font-semibold text-[#1E1B18] hover:bg-[#F3EFE6] cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5 text-[#2B5B4E]" aria-hidden="true" />
                  <span>Listen to Selection</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPassage("")}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#575049] hover:bg-[#EFEAE0] cursor-pointer"
                >
                  Clear selection
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() =>
                handleNarrate(
                  pageData?.content ?? "",
                  `${unitLabel} ${currentPage}`
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D0C1] bg-white px-3 py-2 text-xs font-semibold text-[#1E1B18] hover:bg-[#F3EFE6] cursor-pointer"
            >
              <Volume2 className="h-3.5 w-3.5 text-[#2B5B4E]" aria-hidden="true" />
              <span>Listen to This Page</span>
            </button>
            <button
              type="button"
              onClick={handleAskClick}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2B5B4E] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#21473D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ask PageLight AI</span>
            </button>
          </div>
        </div>

        <div className="mt-3">
          <AudioNarrationBar
            state={audioState}
            languageCode={voiceLang}
            speakerId={speakerId}
            pace={pace}
            onLanguageChange={setVoiceLang}
            onSpeakerChange={setSpeakerId}
            onPaceChange={setPace}
            onPause={pauseAudio}
            onResume={() => void resumeAudio()}
            onStop={stopAudio}
            onReplay={replayAudio}
          />
        </div>

        {selectionNotice && (
          <p
            role="alert"
            className="mt-2 rounded-lg border border-[#F2B8B5] bg-[#FEF3F2] px-3 py-2 text-xs font-medium text-[#912018]"
          >
            {selectionNotice}
          </p>
        )}

        <div
          ref={readerContentRef}
          onMouseUp={captureSelectionFromReader}
          onKeyUp={captureSelectionFromReader}
          onTouchEnd={captureSelectionFromReader}
          tabIndex={0}
          aria-label={`${book.title} ${unitLabel} ${currentPage} content`}
          className={`mt-4 rounded-xl border ${themeStyle.border} ${themeStyle.container} px-5 py-7 sm:px-10 sm:py-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E]`}
        >
          <div
            className={`mx-auto max-w-2xl space-y-5 ${themeStyle.prose}`}
            style={{
              fontSize: `${preferences.fontSize}px`,
              lineHeight: LINE_HEIGHT_MAP[preferences.lineSpacing],
            }}
          >
            {paragraphs.length > 0 ? (
              paragraphs.map((paragraph, idx) => (
                <p key={`${currentPage}-${idx}`} className="whitespace-pre-wrap break-words">
                  {paragraph}
                </p>
              ))
            ) : (
              <p className={`text-sm italic ${themeStyle.muted}`}>
                This {unitLabel.toLowerCase()} has no extractable text. Use Next
                to continue to the next {unitLabel.toLowerCase()}.
              </p>
            )}
          </div>
        </div>

        <nav
          aria-label="Book page navigation"
          className="mt-5 flex items-center justify-between gap-3 border-t border-[#E6E0D4] pt-4"
        >
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => navigateToPage(currentPage - 1)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D0C1] bg-white px-4 py-2.5 text-sm font-semibold text-[#1E1B18] transition-colors hover:bg-[#F3EFE6] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>Previous</span>
          </button>

          <span className="text-sm font-medium text-[#575049]">
            {unitLabel} {currentPage} of {book.totalPages}
          </span>

          <button
            type="button"
            disabled={currentPage >= book.totalPages}
            onClick={() => navigateToPage(currentPage + 1)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D0C1] bg-white px-4 py-2.5 text-sm font-semibold text-[#1E1B18] transition-colors hover:bg-[#F3EFE6] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </nav>
        {onUpdateMemory && showCompanion && (
          <div className="mt-6">
            <BookCompanionPanel
              book={book}
              memory={effectiveMemory}
              onUpdateMemory={onUpdateMemory}
              onJumpToPage={navigateToPage}
              onNarrate={handleNarrate}
            />
          </div>
        )}
      </div>
    </section>
  );
}
