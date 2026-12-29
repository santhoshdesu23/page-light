"use client";

import { Minus, Plus, RotateCcw } from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { LanguageSettingsPanel } from "@/components/i18n/LanguageSettingsPanel";
import {
  DEFAULT_PREFERENCES,
  FONT_SIZE_STEP,
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
} from "@/lib/books/preferences";
import type {
  LineSpacing,
  ReadingPreferences,
  ReadingTheme,
} from "@/lib/books/types";

interface ReadingSettingsProps {
  preferences: ReadingPreferences;
  onChange: (next: ReadingPreferences) => void;
}

const LINE_SPACING_OPTIONS: Array<{ value: LineSpacing; label: string }> = [
  { value: "compact", label: "Compact" },
  { value: "comfortable", label: "Comfortable" },
  { value: "relaxed", label: "Relaxed" },
];

export const THEME_OPTIONS: Array<{
  value: ReadingTheme;
  label: string;
  swatchClass: string;
}> = [
  { value: "paper", label: "Paper", swatchClass: "bg-[#FAF8F4] border-[#D8D0C1]" },
  { value: "sepia", label: "Day Sepia", swatchClass: "bg-[#F4ECD8] border-[#9B7448]" },
  { value: "dark", label: "Sepia Night", swatchClass: "bg-[#29231D] border-[#C49A62]" },
  {
    value: "high-contrast",
    label: "High Contrast",
    swatchClass: "bg-black border-white",
  },
];

export function ReadingSettings({
  preferences,
  onChange,
}: ReadingSettingsProps) {
  const { dict, languagePreferences, updateLanguagePreferences } = useI18n();

  return (
    <div
      aria-label="Reading accessibility settings"
      className="space-y-4 rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-4 text-[var(--pl-fg)] shadow-sm"
    >
      <div className="flex items-center justify-between border-b border-[var(--pl-border)] pb-2.5">
        <h3 className="text-sm font-semibold">{dict.settings.readingSettings}</h3>
        <button
          type="button"
          onClick={() => onChange({ ...DEFAULT_PREFERENCES })}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[var(--pl-muted)] hover:bg-[var(--pl-surface-muted)] hover:text-[var(--pl-fg)] cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <div>
          <span className="block text-xs font-semibold text-[var(--pl-muted)]">
            {dict.settings.fontSize} ({preferences.fontSize}px)
          </span>
          <div className="mt-2 inline-flex items-center gap-2">
            <button
              type="button"
              aria-label="Decrease font size"
              disabled={preferences.fontSize <= MIN_FONT_SIZE}
              onClick={() =>
                onChange({
                  ...preferences,
                  fontSize: Math.max(
                    MIN_FONT_SIZE,
                    preferences.fontSize - FONT_SIZE_STEP
                  ),
                })
              }
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)] disabled:opacity-40 cursor-pointer"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-10 text-center text-sm font-semibold">
              {preferences.fontSize}px
            </span>
            <button
              type="button"
              aria-label="Increase font size"
              disabled={preferences.fontSize >= MAX_FONT_SIZE}
              onClick={() =>
                onChange({
                  ...preferences,
                  fontSize: Math.min(
                    MAX_FONT_SIZE,
                    preferences.fontSize + FONT_SIZE_STEP
                  ),
                })
              }
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)] disabled:opacity-40 cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold text-[var(--pl-muted)]">
            {dict.settings.lineSpacing}
          </span>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {LINE_SPACING_OPTIONS.map((option) => {
              const active = preferences.lineSpacing === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    onChange({ ...preferences, lineSpacing: option.value })
                  }
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-[var(--pl-accent)] text-[var(--pl-accent-fg)]"
                      : "border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)]"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold text-[var(--pl-muted)]">
            {dict.settings.theme}
          </span>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {THEME_OPTIONS.map((option) => {
              const active = preferences.theme === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    onChange({ ...preferences, theme: option.value })
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-[var(--pl-accent)] text-[var(--pl-accent-fg)]"
                      : "border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)]"
                  }`}
                >
                  <span
                    className={`h-3 w-3 rounded-full border ${option.swatchClass}`}
                    aria-hidden="true"
                  />
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <LanguageSettingsPanel
        preferences={languagePreferences}
        onChange={updateLanguagePreferences}
      />
    </div>
  );
}
