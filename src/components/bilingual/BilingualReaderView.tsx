"use client";

import { useState } from "react";
import { Check, Copy, Languages, Loader2, Sparkles, Volume2 } from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { LanguageSelector } from "@/components/i18n/LanguageSelector";
import type { BilingualViewMode } from "@/lib/bilingual/types";
import {
  getLanguageDirection,
  isNarrationSupported,
} from "@/lib/i18n/language-capabilities";
import type { PageLightLanguageCode } from "@/lib/i18n/types";
import type { VoiceLanguageCode } from "@/lib/voice/types";

interface BilingualReaderViewProps {
  originalText: string;
  translatedText: string;
  sourceLanguage: PageLightLanguageCode;
  targetLanguage: PageLightLanguageCode;
  viewMode: BilingualViewMode;
  isTranslating: boolean;
  errorMessage: string | null;
  fontSize: number;
  lineHeight: number;
  proseClassName: string;
  mutedClassName: string;
  onSourceLanguageChange: (code: PageLightLanguageCode) => void;
  onTargetLanguageChange: (code: PageLightLanguageCode) => void;
  onViewModeChange: (mode: BilingualViewMode) => void;
  onTranslatePage: () => void;
  onTranslateSection: () => void;
  onAskAI: (text: string) => void;
  onNarrate?: (text: string, label: string, lang: VoiceLanguageCode) => void;
}

export function BilingualReaderView({
  originalText,
  translatedText,
  sourceLanguage,
  targetLanguage,
  viewMode,
  isTranslating,
  errorMessage,
  fontSize,
  lineHeight,
  proseClassName,
  mutedClassName,
  onSourceLanguageChange,
  onTargetLanguageChange,
  onViewModeChange,
  onTranslatePage,
  onTranslateSection,
  onAskAI,
  onNarrate,
}: BilingualReaderViewProps) {
  const { dict } = useI18n();
  const [copied, setCopied] = useState(false);

  const origParagraphs = originalText
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const transParagraphs = translatedText
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="space-y-3">
      {/* Bilingual Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--pl-border)] bg-[var(--pl-bg)] p-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-40">
            <LanguageSelector
              id="bilingual-source-lang"
              label="Original"
              value={sourceLanguage}
              compact
              onChange={(c) => onSourceLanguageChange(c as PageLightLanguageCode)}
            />
          </div>
          <div className="w-44">
            <LanguageSelector
              id="bilingual-target-lang"
              label="Translation"
              value={targetLanguage}
              compact
              onChange={(c) => onTargetLanguageChange(c as PageLightLanguageCode)}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Bilingual layout"
            className="inline-flex rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] p-0.5"
          >
            {(
              [
                { id: "original", label: "Original" },
                { id: "bilingual", label: "Both" },
                { id: "translated", label: "Translation" },
              ] as Array<{ id: BilingualViewMode; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={viewMode === opt.id}
                onClick={() => onViewModeChange(opt.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                  viewMode === opt.id
                    ? "bg-[var(--pl-accent)] text-[var(--pl-accent-fg)]"
                    : "text-[var(--pl-muted)] hover:text-[var(--pl-fg)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={isTranslating}
            onClick={onTranslatePage}
            className="inline-flex items-center gap-1 rounded-lg bg-[var(--pl-accent)] px-3 py-1.5 font-semibold text-[var(--pl-accent-fg)] hover:bg-[var(--pl-accent-hover)] disabled:opacity-60 cursor-pointer"
          >
            {isTranslating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Languages className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Translate Page</span>
          </button>

          <button
            type="button"
            disabled={isTranslating}
            onClick={onTranslateSection}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3 py-1.5 font-semibold text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)] disabled:opacity-60 cursor-pointer"
          >
            <span>Translate Section</span>
          </button>
        </div>
      </div>

      {errorMessage && (
        <p
          role="alert"
          className="rounded-lg border border-[var(--pl-danger-border)] bg-[var(--pl-danger-bg)] px-3 py-2 text-xs text-[var(--pl-danger-fg)]"
        >
          {errorMessage}
        </p>
      )}

      <div
        className={`grid gap-4 ${
          viewMode === "bilingual" ? "md:grid-cols-2" : "grid-cols-1"
        }`}
      >
        {(viewMode === "original" || viewMode === "bilingual") && (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--pl-border)] pb-1.5 text-xs">
              <span className={`font-semibold ${mutedClassName}`}>
                {dict.reader.originalText}
              </span>
              <button
                type="button"
                onClick={() => onAskAI(originalText)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--pl-accent)] hover:underline cursor-pointer"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>Ask AI</span>
              </button>
            </div>
            <div
              className={`space-y-4 ${proseClassName}`}
              style={{ fontSize: `${fontSize}px`, lineHeight }}
            >
              {origParagraphs.map((p, idx) => (
                <p key={`orig-${idx}`} className="whitespace-pre-wrap break-words">
                  {p}
                </p>
              ))}
            </div>
          </div>
        )}

        {(viewMode === "translated" || viewMode === "bilingual") && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pl-border)] pb-1.5 text-xs">
              <span className={`font-semibold ${mutedClassName}`}>
                {dict.reader.translatedText}
              </span>
              <div className="flex items-center gap-2">
                {translatedText && (
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(translatedText);
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--pl-accent)] hover:underline cursor-pointer"
                  >
                    {copied ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{copied ? dict.common.copied : dict.common.copy}</span>
                  </button>
                )}
                {translatedText && onNarrate && (
                  <button
                    type="button"
                    onClick={() =>
                      onNarrate(
                        translatedText,
                        "Translated Page",
                        isNarrationSupported(targetLanguage)
                          ? (targetLanguage as VoiceLanguageCode)
                          : "en-IN"
                      )
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--pl-accent)] hover:underline cursor-pointer"
                  >
                    <Volume2 className="h-3 w-3" aria-hidden="true" />
                    <span>Listen</span>
                  </button>
                )}
              </div>
            </div>

            {isTranslating ? (
              <div className="flex items-center gap-2 py-8 text-sm text-[var(--pl-accent)]">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>{dict.reader.translating}</span>
              </div>
            ) : translatedText ? (
              <div
                dir={getLanguageDirection(targetLanguage)}
                className={`space-y-4 ${proseClassName}`}
                style={{ fontSize: `${fontSize}px`, lineHeight }}
              >
                {transParagraphs.map((p, idx) => (
                  <p key={`tr-${idx}`} className="whitespace-pre-wrap break-words">
                    {p}
                  </p>
                ))}
              </div>
            ) : (
              <p className={`py-6 text-sm italic ${mutedClassName}`}>
                Click &ldquo;Translate Page&rdquo; or &ldquo;Translate Section&rdquo;
                above to view side-by-side translation.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
