"use client";

import { BookOpen } from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { LanguageSelector } from "@/components/i18n/LanguageSelector";
import { THEME_OPTIONS } from "@/components/books/ReadingSettings";
import type { ReadingTheme } from "@/lib/books/types";
import type { PageLightLanguageCode } from "@/lib/i18n/types";

interface SiteHeaderProps {
  theme?: ReadingTheme;
  onThemeChange?: (theme: ReadingTheme) => void;
}

export function SiteHeader({ theme = "paper", onThemeChange }: SiteHeaderProps) {
  const { dict, languagePreferences, updateLanguagePreferences } = useI18n();

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--pl-border)] bg-[var(--pl-bg)]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <a
          href="#top"
          className="flex items-center gap-2.5 text-[var(--pl-fg)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--pl-accent)] rounded-md"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--pl-accent)] text-[var(--pl-accent-fg)]">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="flex flex-col">
            <span className="text-base font-semibold tracking-tight leading-tight">
              {dict.common.appName}
            </span>
            <span className="text-[11px] text-[var(--pl-muted)] leading-tight">
              {dict.common.tagline}
            </span>
          </span>
        </a>

        <nav aria-label="Primary navigation" className="flex flex-wrap items-center gap-3 sm:gap-4">
          <a
            href="#explore-stories"
            className="text-sm font-medium text-[var(--pl-muted)] hover:text-[var(--pl-fg)] transition-colors"
          >
            {dict.nav.explore}
          </a>
          <a
            href="#my-books"
            className="text-sm font-medium text-[var(--pl-muted)] hover:text-[var(--pl-fg)] transition-colors"
          >
            {dict.nav.myBooks}
          </a>
          <a
            href="#reading-journey"
            className="text-sm font-medium text-[var(--pl-muted)] hover:text-[var(--pl-fg)] transition-colors"
          >
            Journey
          </a>
          <a
            href="#reading-assistant"
            className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3 py-1.5 text-sm font-medium text-[var(--pl-fg)] hover:border-[var(--pl-accent)] hover:text-[var(--pl-accent)] transition-colors"
          >
            {dict.nav.aiAssistant}
          </a>
          <div className="w-40 sm:w-44">
            <LanguageSelector
              id="global-app-language-select"
              value={languagePreferences.appLanguage}
              compact
              searchPlaceholder={dict.settings.searchLanguagePlaceholder}
              onChange={(code) =>
                updateLanguagePreferences({
                  ...languagePreferences,
                  appLanguage: code as PageLightLanguageCode,
                })
              }
            />
          </div>
          {onThemeChange && (
            <label className="flex items-center gap-1.5 text-xs text-[var(--pl-muted)]">
              <span className="sr-only">{dict.nav.themeLabel}</span>
              <select
                id="global-theme-select"
                aria-label={dict.nav.themeLabel}
                value={theme}
                onChange={(e) => onThemeChange(e.target.value as ReadingTheme)}
                className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--pl-fg)] focus:border-[var(--pl-accent)] focus:outline-none cursor-pointer"
              >
                {THEME_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          )}
        </nav>
      </div>
    </header>
  );
}
