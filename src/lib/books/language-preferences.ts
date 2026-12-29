import { resolveLanguageCode } from "../i18n/languages";
import type { LanguagePreferences, PageLightLanguageCode } from "../i18n/types";

export const LANGUAGE_PREFERENCES_STORAGE_KEY =
  "pagelight:language-preferences:v1";

export const DEFAULT_LANGUAGE_PREFERENCES: LanguagePreferences = {
  appLanguage: "en-IN",
  aiResponseLanguage: "en-IN",
  voiceInputLanguage: "auto",
  narrationLanguage: "en-IN",
};

export function normalizeLanguagePreferences(
  raw: Partial<LanguagePreferences> | null | undefined
): LanguagePreferences {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_LANGUAGE_PREFERENCES };
  }

  const appLang = resolveLanguageCode(raw.appLanguage) ?? "en-IN";
  const aiLang = resolveLanguageCode(raw.aiResponseLanguage) ?? "en-IN";
  const voiceLang =
    raw.voiceInputLanguage === "auto"
      ? "auto"
      : resolveLanguageCode(raw.voiceInputLanguage) ?? "auto";
  const narrationLang: PageLightLanguageCode =
    resolveLanguageCode(raw.narrationLanguage) ?? "en-IN";

  return {
    appLanguage: appLang,
    aiResponseLanguage: aiLang,
    voiceInputLanguage: voiceLang,
    narrationLanguage: narrationLang,
  };
}

export function loadLanguagePreferences(): LanguagePreferences {
  if (typeof window === "undefined") {
    return { ...DEFAULT_LANGUAGE_PREFERENCES };
  }
  try {
    const raw = window.localStorage.getItem(LANGUAGE_PREFERENCES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_LANGUAGE_PREFERENCES };
    return normalizeLanguagePreferences(
      JSON.parse(raw) as Partial<LanguagePreferences>
    );
  } catch {
    return { ...DEFAULT_LANGUAGE_PREFERENCES };
  }
}

export function saveLanguagePreferences(prefs: LanguagePreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      LANGUAGE_PREFERENCES_STORAGE_KEY,
      JSON.stringify(normalizeLanguagePreferences(prefs))
    );
  } catch {
    // Ignore storage quota errors
  }
}
