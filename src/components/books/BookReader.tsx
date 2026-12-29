"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Languages,
  Loader2,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import { AdaptiveModeSelector } from "@/components/adaptive-reading/AdaptiveModeSelector";
import { BilingualReaderView } from "@/components/bilingual/BilingualReaderView";
import { useI18n } from "@/components/i18n/I18nProvider";
import { LanguageSelector } from "@/components/i18n/LanguageSelector";
import { AudioNarrationBar } from "@/components/voice/AudioNarrationBar";
import {
  buildAdaptiveCacheKey,
  getAdaptiveReadingCache,
  loadDefaultAdaptiveMode,
  saveAdaptiveReadingCache,
  saveDefaultAdaptiveMode,
} from "@/lib/adaptive-reading/storage";
import type { AdaptiveReadingMode } from "@/lib/adaptive-reading/types";
import {
  buildBilingualCacheKey,
  getBilingualTranslation,
  saveBilingualTranslation,
} from "@/lib/bilingual/storage";
import type { BilingualViewMode } from "@/lib/bilingual/types";
import {
  getLanguageDirection,
  isNarrationSupported,
} from "@/lib/i18n/language-capabilities";
import type { PageLightLanguageCode } from "@/lib/i18n/types";
import { createEmptyMemory, hashContent } from "@/lib/memory/history";
import { detectBookSections, getSectionForPage } from "@/lib/memory/sections";
import { INACTIVITY_TIMEOUT_MS } from "@/lib/reading-journey/tracker";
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
import { MiniReaderDock } from "./MiniReaderDock";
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
  onActiveReadingTick?: (elapsedSeconds: number) => void;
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
    container: "bg-[#F4ECD8] text-[#433629]",
    prose: "text-[#433629]",
    muted: "text-[#6B5845]",
    border: "border-[#DFD2B5]",
  },
  dark: {
    container: "bg-[#332B22] text-[#E8D8B9]",
    prose: "text-[#E8D8B9]",
    muted: "text-[#BDA98A]",
    border: "border-[#4A3F33]",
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
  onActiveReadingTick,
  onAskAI,
  onClose,
}: BookReaderProps) {
  const { dict, languagePreferences } = useI18n();
  const readerContentRef = useRef<HTMLDivElement | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showBookmarks, setShowBookmarks] = useState(false);
  const [showCompanion, setShowCompanion] = useState(true);
  const [selectedPassage, setSelectedPassage] = useState("");
  const [selectionNotice, setSelectionNotice] = useState<string | null>(null);
  const [bookmarkFeedback, setBookmarkFeedback] = useState<string | null>(null);
  const [voiceLang, setVoiceLang] = useState<VoiceLanguageCode>(
    languagePreferences.narrationLanguage
  );
  const [speakerId, setSpeakerId] = useState<string>(
    () =>
      getSpeakersForLanguage(
        isNarrationSupported(languagePreferences.narrationLanguage)
          ? languagePreferences.narrationLanguage
          : "en-IN"
      )[0]?.id ?? "aparna_en_companion"
  );
  const [pace, setPace] = useState<number>(1.0);
  const [isTranslatingForAudio, setIsTranslatingForAudio] = useState(false);
  const [showTranslationPanel, setShowTranslationPanel] = useState(false);
  const [translationSourceText, setTranslationSourceText] = useState("");
  const [translateTargetLang, setTranslateTargetLang] =
    useState<PageLightLanguageCode>(languagePreferences.aiResponseLanguage);
  const [translatedOutput, setTranslatedOutput] = useState("");
  const [isTranslatingText, setIsTranslatingText] = useState(false);
  const [translationError, setTranslationError] = useState<string | null>(null);
  const [copiedTranslation, setCopiedTranslation] = useState(false);
  const translationCacheRef = useRef<Map<string, string>>(new Map());

  // Bilingual reading state
  const [bilingualActive, setBilingualActive] = useState(false);
  const [bilingualSourceLang, setBilingualSourceLang] =
    useState<PageLightLanguageCode>("en-IN");
  const [bilingualTargetLang, setBilingualTargetLang] =
    useState<PageLightLanguageCode>(
      languagePreferences.aiResponseLanguage === "en-IN"
        ? "hi-IN"
        : languagePreferences.aiResponseLanguage
    );
  const [bilingualViewMode, setBilingualViewMode] =
    useState<BilingualViewMode>("bilingual");
  const [bilingualTranslatedText, setBilingualTranslatedText] = useState("");
  const [isBilingualLoading, setIsBilingualLoading] = useState(false);
  const [bilingualError, setBilingualError] = useState<string | null>(null);

  // Adaptive reading state
  const [defaultAdaptiveMode, setDefaultAdaptiveMode] =
    useState<AdaptiveReadingMode>(() => loadDefaultAdaptiveMode());
  const [adaptiveMode, setAdaptiveMode] = useState<AdaptiveReadingMode>(() =>
    loadDefaultAdaptiveMode()
  );
  const [adaptedText, setAdaptedText] = useState<string | null>(null);
  const [isAdaptiveLoading, setIsAdaptiveLoading] = useState(false);
  const [adaptiveError, setAdaptiveError] = useState<string | null>(null);

  // Mobile / Compact Reader layout modes
  const [readerLayout, setReaderLayout] = useState<
    "standard" | "one-hand" | "split" | "mini"
  >("standard");
  const [oneHandSide, setOneHandSide] = useState<"left" | "right">("right");

  // Active reading session tracker (ignores idle browser time)
  const lastActivityRef = useRef<number>(0);
  useEffect(() => {
    lastActivityRef.current = Date.now();
    const bumpActivity = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener("mousemove", bumpActivity);
    window.addEventListener("keydown", bumpActivity);
    window.addEventListener("scroll", bumpActivity, { passive: true });
    window.addEventListener("touchstart", bumpActivity, { passive: true });

    const intervalId = window.setInterval(() => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastActivityRef.current <= INACTIVITY_TIMEOUT_MS
      ) {
        onActiveReadingTick?.(30);
      }
    }, 30_000);

    return () => {
      window.removeEventListener("mousemove", bumpActivity);
      window.removeEventListener("keydown", bumpActivity);
      window.removeEventListener("scroll", bumpActivity);
      window.removeEventListener("touchstart", bumpActivity);
      window.clearInterval(intervalId);
    };
  }, [onActiveReadingTick]);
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

  async function runTranslation(
    sourceText: string,
    targetLang: PageLightLanguageCode
  ) {
    const cleaned = sourceText.trim();
    if (!cleaned) {
      setSelectionNotice("Select text or open a page with text to translate.");
      return;
    }

    setTranslationSourceText(cleaned);
    setShowTranslationPanel(true);
    setTranslationError(null);
    setCopiedTranslation(false);

    const cacheKey = `${hashContent(cleaned)}:${targetLang}`;
    const cached = translationCacheRef.current.get(cacheKey);
    if (cached) {
      setTranslatedOutput(cached);
      return;
    }

    setIsTranslatingText(true);
    try {
      const response = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: cleaned,
          sourceLanguage: "en-IN",
          targetLanguage: targetLang,
        }),
      });
      const data = (await response.json()) as {
        translatedText?: string;
        error?: string;
      };
      if (!response.ok || !data.translatedText) {
        throw new Error(data.error || dict.reader.translationError);
      }
      translationCacheRef.current.set(cacheKey, data.translatedText);
      setTranslatedOutput(data.translatedText);
    } catch (error) {
      setTranslationError(
        error instanceof Error ? error.message : dict.reader.translationError
      );
    } finally {
      setIsTranslatingText(false);
    }
  }

  async function handleListenInEnglishFallback(rawText: string) {
    const cleaned = rawText.trim();
    if (!cleaned) return;
    setIsTranslatingForAudio(true);
    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: cleaned,
          sourceLanguage: voiceLang,
          targetLanguage: "en-IN",
        }),
      });
      const data = (await res.json()) as { translatedText?: string };
      const enSpeaker =
        getSpeakersForLanguage("en-IN")[0]?.id ?? "aparna_en_companion";
      setVoiceLang("en-IN");
      setSpeakerId(enSpeaker);
      await startNarration({
        text: data.translatedText || cleaned,
        label: `${unitLabel} ${currentPage} (English)`,
        languageCode: "en-IN",
        speaker: enSpeaker,
        pace,
      });
    } finally {
      setIsTranslatingForAudio(false);
    }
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

  async function handleAdaptiveModeChange(nextMode: AdaptiveReadingMode) {
    setAdaptiveMode(nextMode);
    setAdaptiveError(null);
    if (nextMode === "standard") {
      setAdaptedText(null);
      return;
    }

    const source = (pageData?.content ?? "").trim();
    if (!source) return;
    const langCode = languagePreferences.aiResponseLanguage;
    const key = buildAdaptiveCacheKey({
      bookId: book.id,
      pageNumber: currentPage,
      mode: nextMode,
      sourceHash: hashContent(source),
      languageCode: langCode,
    });

    try {
      const cached = await getAdaptiveReadingCache(key);
      if (cached) {
        setAdaptedText(cached.adaptedText);
        return;
      }
    } catch {
      // ignore cache read error
    }

    setIsAdaptiveLoading(true);
    try {
      const res = await fetch("/api/adaptive-reading", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: source.slice(0, 7500),
          mode: nextMode,
          language: langCode,
          bookTitle: book.title,
          pageNumber: currentPage,
        }),
      });
      const data = (await res.json()) as { adaptedText?: string; error?: string };
      if (!res.ok || !data.adaptedText) {
        throw new Error(data.error || "Could not adapt passage.");
      }
      setAdaptedText(data.adaptedText);
      try {
        await saveAdaptiveReadingCache({
          cacheKey: key,
          bookId: book.id,
          pageNumber: currentPage,
          mode: nextMode,
          sourceHash: hashContent(source),
          languageCode: langCode,
          adaptedText: data.adaptedText,
          updatedAt: new Date().toISOString(),
        });
      } catch {
        // ignore cache write error
      }
    } catch (err) {
      setAdaptiveError(
        err instanceof Error ? err.message : "Adaptive reading failed."
      );
      setAdaptiveMode("standard");
      setAdaptedText(null);
    } finally {
      setIsAdaptiveLoading(false);
    }
  }

  async function runBilingualTranslate(scope: "page" | "section") {
    const sections = detectBookSections(book);
    const currentSection = getSectionForPage(sections, currentPage);
    const sectionId = currentSection?.id ?? `page-${currentPage}`;
    const rawText =
      scope === "section" && currentSection
        ? book.pages
            .filter(
              (p) =>
                p.pageNumber >= currentSection.startPage &&
                p.pageNumber <= currentSection.endPage
            )
            .map((p) => p.content)
            .join("\n\n")
            .slice(0, 12000)
        : pageData?.content ?? "";

    const cleaned = rawText.trim();
    if (!cleaned) return;

    setBilingualError(null);
    const sourceHash = hashContent(cleaned);
    const cacheKey = buildBilingualCacheKey({
      bookId: book.id,
      sectionId: scope === "section" ? sectionId : `page-${currentPage}`,
      sourceHash,
      sourceLanguage: bilingualSourceLang,
      targetLanguage: bilingualTargetLang,
    });

    try {
      const cached = await getBilingualTranslation(cacheKey);
      if (cached) {
        setBilingualTranslatedText(cached.translatedText);
        return;
      }
    } catch {
      // ignore cache read error
    }

    setIsBilingualLoading(true);
    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: cleaned,
          sourceLanguage: bilingualSourceLang,
          targetLanguage: bilingualTargetLang,
        }),
      });
      const data = (await res.json()) as {
        translatedText?: string;
        error?: string;
      };
      if (!res.ok || !data.translatedText) {
        throw new Error(data.error || dict.reader.translationError);
      }
      setBilingualTranslatedText(data.translatedText);
      try {
        await saveBilingualTranslation({
          cacheKey,
          bookId: book.id,
          sectionId: scope === "section" ? sectionId : `page-${currentPage}`,
          sourceHash,
          sourceLanguage: bilingualSourceLang,
          targetLanguage: bilingualTargetLang,
          translatedText: data.translatedText,
          updatedAt: new Date().toISOString(),
        });
      } catch {
        // ignore cache write error
      }
    } catch (err) {
      setBilingualError(
        err instanceof Error ? err.message : dict.reader.translationError
      );
    } finally {
      setIsBilingualLoading(false);
    }
  }

  const displayedContent =
    adaptiveMode !== "standard" && adaptedText
      ? adaptedText
      : pageData?.content ?? "";

  const paragraphs = displayedContent
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (readerLayout === "mini") {
    return (
      <MiniReaderDock
        bookTitle={book.title}
        currentPage={currentPage}
        totalPages={book.totalPages}
        percentage={book.readingProgress.percentage}
        audioStatus={audioState.status}
        onPrevPage={() => navigateToPage(Math.max(1, currentPage - 1))}
        onNextPage={() =>
          navigateToPage(Math.min(book.totalPages, currentPage + 1))
        }
        onToggleAudio={() => {
          if (audioState.status === "playing") {
            pauseAudio();
          } else if (audioState.status === "paused") {
            void resumeAudio();
          } else {
            handleNarrate(
              pageData?.content ?? "",
              `${unitLabel} ${currentPage}`
            );
          }
        }}
        onExpand={() => setReaderLayout("standard")}
        onClose={() => {
          stopAudio();
          onClose();
        }}
      />
    );
  }

  return (
    <section
      aria-labelledby="reader-book-title"
      className="mx-auto w-full max-w-5xl px-4 pb-10 sm:px-6"
    >
      <div className="rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-4 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--pl-border)] pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                stopAudio();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3 py-2 text-xs font-semibold text-[var(--pl-fg)] transition-colors hover:bg-[var(--pl-surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pl-accent)] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to My Books</span>
            </button>

            <div className="min-w-0">
              <h2
                id="reader-book-title"
                className="truncate text-base font-bold text-[var(--pl-fg)] sm:text-lg"
              >
                {book.title}
              </h2>
              <p className="text-xs text-[var(--pl-muted)]">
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
                    ? "border-[var(--pl-accent)] bg-[var(--pl-accent-soft)] text-[var(--pl-accent)]"
                    : "border-[var(--pl-border-strong)] bg-[var(--pl-surface)] text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)]"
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
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pl-accent)] cursor-pointer ${
                isBookmarked
                  ? "border-[var(--pl-accent)] bg-[var(--pl-accent-soft)] text-[var(--pl-accent)]"
                  : "border-[var(--pl-border-strong)] bg-[var(--pl-surface)] text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)]"
              }`}
            >
              <Bookmark
                className={`h-4 w-4 ${isBookmarked ? "fill-[var(--pl-accent)]" : ""}`}
                aria-hidden="true"
              />
              <span>{isBookmarked ? "Bookmarked" : "Bookmark"}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowBookmarks((prev) => !prev)}
              aria-expanded={showBookmarks}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3 py-2 text-xs font-semibold text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pl-accent)] cursor-pointer"
            >
              <span>Bookmarks ({book.bookmarks.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              aria-expanded={showSettings}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3 py-2 text-xs font-semibold text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pl-accent)] cursor-pointer"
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
                    ? "border-[var(--pl-accent)] bg-[var(--pl-accent)] text-[var(--pl-accent-fg)]"
                    : "border-[var(--pl-border-strong)] bg-[var(--pl-surface)] text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)]"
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
            className="mt-3 rounded-lg bg-[var(--pl-accent-soft)] px-3 py-2 text-xs font-medium text-[var(--pl-accent)]"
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

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] px-4 py-2.5">
          <p className="text-xs text-[var(--pl-muted)]">
            {selectedPassage
              ? `Selected ${selectedPassage.length.toLocaleString()} characters from this ${unitLabel.toLowerCase()}.`
              : "Highlight any difficult paragraph below to ask PageLight AI."}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Reader layout mode"
              className="inline-flex rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] p-0.5 text-[11px]"
            >
              {(
                [
                  { id: "standard", label: "Standard" },
                  { id: "one-hand", label: "One-Hand" },
                  { id: "split", label: "Split" },
                  { id: "mini", label: "Mini" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={readerLayout === m.id}
                  onClick={() => {
                    setReaderLayout(m.id);
                    if (m.id === "split") {
                      setBilingualActive(true);
                    }
                  }}
                  className={`rounded-md px-2 py-1 font-semibold cursor-pointer ${
                    readerLayout === m.id
                      ? "bg-[var(--pl-accent)] text-[var(--pl-accent-fg)]"
                      : "text-[var(--pl-muted)] hover:text-[var(--pl-fg)]"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setBilingualActive((prev) => !prev)}
              aria-pressed={bilingualActive}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                bilingualActive
                  ? "border-[var(--pl-accent)] bg-[var(--pl-accent-soft)] text-[var(--pl-accent)]"
                  : "border-[var(--pl-border-strong)] bg-[var(--pl-surface)] text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)]"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bilingual Mode</span>
            </button>
            {selectedPassage && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    handleNarrate(selectedPassage, "Selected passage")
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3 py-2 text-xs font-semibold text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)] cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5 text-[var(--pl-accent)]" aria-hidden="true" />
                  <span>Listen to Selection</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPassage("")}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--pl-muted)] hover:bg-[var(--pl-surface-muted)] cursor-pointer"
                >
                  Clear selection
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() =>
                void runTranslation(
                  selectedPassage.trim() || pageData?.content || "",
                  translateTargetLang
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3 py-2 text-xs font-semibold text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)] cursor-pointer"
            >
              <Languages className="h-3.5 w-3.5 text-[var(--pl-accent)]" aria-hidden="true" />
              <span>
                {selectedPassage.trim()
                  ? dict.reader.translateSelection
                  : dict.reader.translatePage}
              </span>
            </button>
            <button
              type="button"
              onClick={() =>
                handleNarrate(
                  pageData?.content ?? "",
                  `${unitLabel} ${currentPage}`
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3 py-2 text-xs font-semibold text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)] cursor-pointer"
            >
              <Volume2 className="h-3.5 w-3.5 text-[var(--pl-accent)]" aria-hidden="true" />
              <span>{dict.voice.listenToPage}</span>
            </button>
            <button
              type="button"
              onClick={handleAskClick}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--pl-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--pl-accent-fg)] transition-colors hover:bg-[var(--pl-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pl-accent)] cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{dict.reader.askAiAboutSelection}</span>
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
            isTranslatingForAudio={isTranslatingForAudio}
            onListenInEnglish={() =>
              void handleListenInEnglishFallback(
                selectedPassage.trim() || pageData?.content || ""
              )
            }
          />
        </div>

        {showTranslationPanel && (
          <div
            aria-label="Passage translation panel"
            className="mt-3 rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-4 text-xs text-[var(--pl-fg)] shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pl-border)] pb-3">
              <div className="flex items-center gap-2">
                <Languages className="h-4 w-4 text-[var(--pl-accent)]" aria-hidden="true" />
                <span className="text-sm font-semibold">
                  {dict.reader.targetLanguage}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="w-56">
                  <LanguageSelector
                    id="reader-translate-target"
                    value={translateTargetLang}
                    compact
                    searchPlaceholder={dict.settings.searchLanguagePlaceholder}
                    onChange={(code) => {
                      const nextLang = code as PageLightLanguageCode;
                      setTranslateTargetLang(nextLang);
                      void runTranslation(translationSourceText, nextLang);
                    }}
                  />
                </div>
                {translatedOutput && (
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(translatedOutput);
                      setCopiedTranslation(true);
                      window.setTimeout(() => setCopiedTranslation(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-2.5 py-1.5 font-medium hover:bg-[var(--pl-surface-muted)] cursor-pointer"
                  >
                    {copiedTranslation ? (
                      <Check className="h-3.5 w-3.5 text-[var(--pl-accent)]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {copiedTranslation
                        ? dict.common.copied
                        : dict.reader.copyTranslation}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onAskAI(translationSourceText)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--pl-accent)] px-2.5 py-1.5 font-semibold text-[var(--pl-accent-fg)] hover:bg-[var(--pl-accent-hover)] cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{dict.reader.askAiAboutSelection}</span>
                </button>
                <button
                  type="button"
                  aria-label={dict.common.close}
                  onClick={() => setShowTranslationPanel(false)}
                  className="rounded-lg p-1.5 text-[var(--pl-muted)] hover:bg-[var(--pl-surface-muted)] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-[var(--pl-border)] bg-[var(--pl-bg)] p-3">
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--pl-muted)]">
                  {dict.reader.originalText}
                </p>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--pl-fg)]">
                  {translationSourceText}
                </p>
              </div>

              <div className="rounded-lg border border-[var(--pl-border)] bg-[var(--pl-bg)] p-3">
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--pl-muted)]">
                  {dict.reader.translatedText}
                </p>
                {isTranslatingText ? (
                  <div className="flex items-center gap-2 py-4 text-sm text-[var(--pl-accent)]">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>{dict.reader.translating}</span>
                  </div>
                ) : translationError ? (
                  <p className="text-sm text-[var(--pl-danger-fg)]">
                    {translationError}
                  </p>
                ) : (
                  <p
                    dir={getLanguageDirection(translateTargetLang)}
                    className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--pl-fg)]"
                  >
                    {translatedOutput}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {selectionNotice && (
          <p
            role="alert"
            className="mt-2 rounded-lg border border-[var(--pl-danger-border)] bg-[var(--pl-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--pl-danger-fg)]"
          >
            {selectionNotice}
          </p>
        )}

        <div className="mt-3">
          <AdaptiveModeSelector
            mode={adaptiveMode}
            defaultMode={defaultAdaptiveMode}
            isLoading={isAdaptiveLoading}
            onChangeMode={(m) => void handleAdaptiveModeChange(m)}
            onSetDefaultMode={(m) => {
              setDefaultAdaptiveMode(m);
              saveDefaultAdaptiveMode(m);
            }}
          />
          {adaptiveError && (
            <p
              role="alert"
              className="mt-2 rounded-lg border border-[var(--pl-danger-border)] bg-[var(--pl-danger-bg)] px-3 py-2 text-xs text-[var(--pl-danger-fg)]"
            >
              {adaptiveError}
            </p>
          )}
        </div>

        <div
          ref={readerContentRef}
          onMouseUp={captureSelectionFromReader}
          onKeyUp={captureSelectionFromReader}
          onTouchEnd={captureSelectionFromReader}
          tabIndex={0}
          aria-label={`${book.title} ${unitLabel} ${currentPage} content`}
          className={`mt-4 rounded-xl border ${themeStyle.border} ${themeStyle.container} px-5 py-7 sm:px-10 sm:py-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pl-accent)]`}
        >
          {bilingualActive ? (
            <BilingualReaderView
              originalText={displayedContent}
              translatedText={bilingualTranslatedText}
              sourceLanguage={bilingualSourceLang}
              targetLanguage={bilingualTargetLang}
              viewMode={bilingualViewMode}
              isTranslating={isBilingualLoading}
              errorMessage={bilingualError}
              fontSize={preferences.fontSize}
              lineHeight={LINE_HEIGHT_MAP[preferences.lineSpacing]}
              proseClassName={themeStyle.prose}
              mutedClassName={themeStyle.muted}
              onSourceLanguageChange={setBilingualSourceLang}
              onTargetLanguageChange={setBilingualTargetLang}
              onViewModeChange={setBilingualViewMode}
              onTranslatePage={() => void runBilingualTranslate("page")}
              onTranslateSection={() => void runBilingualTranslate("section")}
              onAskAI={(text) => onAskAI(text)}
              onNarrate={(text, label, lang) =>
                handleNarrate(text, label, lang)
              }
            />
          ) : (
          <div
            className={`mx-auto max-w-2xl space-y-5 ${themeStyle.prose}`}
            style={{
              fontSize: `${preferences.fontSize}px`,
              lineHeight: LINE_HEIGHT_MAP[preferences.lineSpacing],
            }}
          >
            {isAdaptiveLoading ? (
              <div className="flex items-center gap-2 py-8 text-sm text-[var(--pl-accent)]">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Adapting passage for {adaptiveMode} mode...</span>
              </div>
            ) : paragraphs.length > 0 ? (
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
          )}
        </div>

        <nav
          aria-label="Book page navigation"
          className="mt-5 flex items-center justify-between gap-3 border-t border-[var(--pl-border)] pt-4"
        >
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => navigateToPage(currentPage - 1)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--pl-fg)] transition-colors hover:bg-[var(--pl-surface-muted)] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pl-accent)] cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>Previous</span>
          </button>

          <span className="text-sm font-medium text-[var(--pl-muted)]">
            {unitLabel} {currentPage} of {book.totalPages}
          </span>

          <button
            type="button"
            disabled={currentPage >= book.totalPages}
            onClick={() => navigateToPage(currentPage + 1)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--pl-fg)] transition-colors hover:bg-[var(--pl-surface-muted)] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pl-accent)] cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </nav>
        {readerLayout === "one-hand" && (
          <div
            aria-label="One-hand reader toolbar"
            className={`sticky bottom-3 z-20 mt-4 flex ${
              oneHandSide === "left" ? "justify-start" : "justify-end"
            }`}
          >
            <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[var(--pl-border-strong)] bg-[var(--pl-surface)]/95 p-2 shadow-lg backdrop-blur-sm text-xs">
              <button
                type="button"
                onClick={() =>
                  setOneHandSide((s) => (s === "left" ? "right" : "left"))
                }
                className="rounded-lg border border-[var(--pl-border)] bg-[var(--pl-bg)] px-2 py-1.5 text-[11px] font-medium text-[var(--pl-muted)] cursor-pointer"
              >
                {oneHandSide === "left" ? "Left → Right" : "Right → Left"}
              </button>
              <button
                type="button"
                disabled={currentPage <= 1}
                aria-label="One-hand previous page"
                onClick={() => navigateToPage(currentPage - 1)}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="One-hand bookmark"
                onClick={handleBookmarkButton}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] cursor-pointer"
              >
                <Bookmark
                  className={`h-4 w-4 ${isBookmarked ? "fill-[var(--pl-accent)] text-[var(--pl-accent)]" : ""}`}
                />
              </button>
              <button
                type="button"
                aria-label="One-hand audio"
                onClick={() =>
                  handleNarrate(
                    pageData?.content ?? "",
                    `${unitLabel} ${currentPage}`
                  )
                }
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] cursor-pointer"
              >
                <Volume2 className="h-4 w-4 text-[var(--pl-accent)]" />
              </button>
              <button
                type="button"
                disabled={currentPage >= book.totalPages}
                aria-label="One-hand next page"
                onClick={() => navigateToPage(currentPage + 1)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--pl-accent)] text-[var(--pl-accent-fg)] disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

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
