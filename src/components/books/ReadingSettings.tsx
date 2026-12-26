"use client";

import { Minus, Plus, RotateCcw } from "lucide-react";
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

const THEME_OPTIONS: Array<{
  value: ReadingTheme;
  label: string;
  swatchClass: string;
}> = [
  { value: "paper", label: "Paper", swatchClass: "bg-[#FAF8F4] border-[#D8D0C1]" },
  { value: "sepia", label: "Warm Sepia", swatchClass: "bg-[#F4ECD8] border-[#D7C7A5]" },
  { value: "dark", label: "Dark", swatchClass: "bg-[#18181B] border-[#3F3F46]" },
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
  return (
    <div
      aria-label="Reading accessibility settings"
      className="rounded-xl border border-[#E6E0D4] bg-white p-4 text-[#1E1B18] shadow-sm"
    >
      <div className="flex items-center justify-between border-b border-[#EFEAE0] pb-2.5">
        <h3 className="text-sm font-semibold">Reading Settings</h3>
        <button
          type="button"
          onClick={() => onChange({ ...DEFAULT_PREFERENCES })}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#575049] hover:bg-[#F3EFE6] hover:text-[#1E1B18] cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-3">
        <div>
          <span className="block text-xs font-semibold text-[#575049]">
            Font Size ({preferences.fontSize}px)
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
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D8D0C1] bg-[#FAF8F4] text-[#1E1B18] hover:bg-[#F3EFE6] disabled:opacity-40 cursor-pointer"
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
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D8D0C1] bg-[#FAF8F4] text-[#1E1B18] hover:bg-[#F3EFE6] disabled:opacity-40 cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold text-[#575049]">
            Line Spacing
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
                      ? "bg-[#2B5B4E] text-white"
                      : "border border-[#D8D0C1] bg-[#FAF8F4] text-[#1E1B18] hover:bg-[#F3EFE6]"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold text-[#575049]">
            Reading Theme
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
                      ? "bg-[#2B5B4E] text-white"
                      : "border border-[#D8D0C1] bg-[#FAF8F4] text-[#1E1B18] hover:bg-[#F3EFE6]"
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
    </div>
  );
}
