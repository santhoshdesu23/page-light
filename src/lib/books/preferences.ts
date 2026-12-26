import type { LineSpacing, ReadingPreferences, ReadingTheme } from "./types";

export const PREFERENCES_STORAGE_KEY = "pagelight:reading-preferences:v1";
export const MIN_FONT_SIZE = 16;
export const MAX_FONT_SIZE = 28;
export const FONT_SIZE_STEP = 2;

export const DEFAULT_PREFERENCES: ReadingPreferences = {
  fontSize: 18,
  lineSpacing: "comfortable",
  theme: "paper",
};

const VALID_THEMES = new Set<ReadingTheme>([
  "paper",
  "sepia",
  "dark",
  "high-contrast",
]);

const VALID_SPACINGS = new Set<LineSpacing>([
  "compact",
  "comfortable",
  "relaxed",
]);

export function clampFontSize(size: number): number {
  if (!Number.isFinite(size)) return DEFAULT_PREFERENCES.fontSize;
  return Math.min(Math.max(Math.round(size), MIN_FONT_SIZE), MAX_FONT_SIZE);
}

export function normalizePreferences(
  raw: Partial<ReadingPreferences> | null | undefined
): ReadingPreferences {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_PREFERENCES };
  }

  return {
    fontSize: clampFontSize(raw.fontSize ?? DEFAULT_PREFERENCES.fontSize),
    lineSpacing: VALID_SPACINGS.has(raw.lineSpacing as LineSpacing)
      ? (raw.lineSpacing as LineSpacing)
      : DEFAULT_PREFERENCES.lineSpacing,
    theme: VALID_THEMES.has(raw.theme as ReadingTheme)
      ? (raw.theme as ReadingTheme)
      : DEFAULT_PREFERENCES.theme,
  };
}

export function loadPreferences(): ReadingPreferences {
  if (typeof window === "undefined") {
    return { ...DEFAULT_PREFERENCES };
  }

  try {
    const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    return normalizePreferences(JSON.parse(raw) as Partial<ReadingPreferences>);
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function savePreferences(prefs: ReadingPreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify(normalizePreferences(prefs))
    );
  } catch {
    // Ignore localStorage quota/privacy errors cleanly
  }
}
