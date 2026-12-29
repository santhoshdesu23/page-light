import {
  ALL_SUPPORTED_LANGUAGES,
  DIRECT_CHAT_AND_NARRATION_CODES,
  getLanguageEntry,
  resolveLanguageCode,
} from "./languages";
import type { LanguageEntry } from "./types";

export function isChatSupported(languageCode: string | null | undefined): boolean {
  const resolved = resolveLanguageCode(languageCode);
  if (!resolved) return false;
  return DIRECT_CHAT_AND_NARRATION_CODES.has(resolved);
}

export function isSpeechInputSupported(
  languageCode: string | null | undefined
): boolean {
  if (languageCode === "auto") return true;
  const entry = getLanguageEntry(languageCode);
  return Boolean(entry?.speechInputSupported);
}

export function isTranslationSupported(
  languageCode: string | null | undefined
): boolean {
  const entry = getLanguageEntry(languageCode);
  return Boolean(entry?.translationSupported);
}

export function isNarrationSupported(
  languageCode: string | null | undefined
): boolean {
  const resolved = resolveLanguageCode(languageCode);
  if (!resolved) return false;
  return DIRECT_CHAT_AND_NARRATION_CODES.has(resolved);
}

export function getDirectChatLanguages(): LanguageEntry[] {
  return ALL_SUPPORTED_LANGUAGES.filter((lang) => lang.directChatSupported);
}

export function getNativeNarrationLanguages(): LanguageEntry[] {
  return ALL_SUPPORTED_LANGUAGES.filter(
    (lang) => lang.nativeNarrationSupported
  );
}

export function getLanguageDirection(
  languageCode: string | null | undefined
): "ltr" | "rtl" {
  const entry = getLanguageEntry(languageCode);
  return entry?.direction ?? "ltr";
}
