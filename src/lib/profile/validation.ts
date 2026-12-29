import { resolveLanguageCode } from "@/lib/i18n/languages";
import {
  AVATAR_PRESETS,
  PROFILE_GENRE_OPTIONS,
  type UserProfilePreferences,
} from "./types";

const ALLOWED_TOP_LEVEL_KEYS = new Set([
  "displayName",
  "bio",
  "avatarPreset",
  "favoriteGenres",
  "preferences",
]);

const ALLOWED_PREFERENCE_KEYS = new Set([
  "interfaceLanguage",
  "readingLanguage",
  "voiceLanguage",
  "narrationLanguage",
  "adaptiveMode",
  "dailyPageGoal",
  "theme",
]);

const ALLOWED_ADAPTIVE_MODES = new Set([
  "standard",
  "simple",
  "summary-first",
  "dyslexia-friendly",
  "story-mode",
]);

const ALLOWED_THEMES = new Set(["paper", "sepia", "dark", "high-contrast"]);
const ALLOWED_AVATARS = new Set<string>(AVATAR_PRESETS);
const ALLOWED_GENRES = new Set<string>(PROFILE_GENRE_OPTIONS);

export interface ValidatedProfilePatch {
  displayName?: string;
  bio?: string;
  avatarPreset?: string;
  favoriteGenres?: string[];
  preferences?: Partial<UserProfilePreferences>;
}

export function validateProfilePatchPayload(
  body: unknown
): { ok: true; data: ValidatedProfilePatch } | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const record = body as Record<string, unknown>;

  // Reject unexpected keys (prevents mass assignment & userId injection)
  for (const key of Object.keys(record)) {
    if (!ALLOWED_TOP_LEVEL_KEYS.has(key)) {
      return {
        ok: false,
        error: `Field "${key}" is not allowed in profile updates.`,
      };
    }
  }

  const patch: ValidatedProfilePatch = {};

  if ("displayName" in record) {
    if (typeof record.displayName !== "string") {
      return { ok: false, error: "displayName must be a string." };
    }
    const trimmed = record.displayName.trim();
    if (trimmed.length < 1 || trimmed.length > 60) {
      return {
        ok: false,
        error: "Display name must be between 1 and 60 characters.",
      };
    }
    patch.displayName = trimmed;
  }

  if ("bio" in record) {
    if (typeof record.bio !== "string") {
      return { ok: false, error: "bio must be a string." };
    }
    const trimmed = record.bio.trim();
    if (trimmed.length > 280) {
      return { ok: false, error: "Bio must be 280 characters or fewer." };
    }
    patch.bio = trimmed;
  }

  if ("avatarPreset" in record) {
    if (
      typeof record.avatarPreset !== "string" ||
      !ALLOWED_AVATARS.has(record.avatarPreset)
    ) {
      return { ok: false, error: "Invalid avatarPreset selection." };
    }
    patch.avatarPreset = record.avatarPreset;
  }

  if ("favoriteGenres" in record) {
    if (!Array.isArray(record.favoriteGenres)) {
      return { ok: false, error: "favoriteGenres must be an array." };
    }
    const deduped: string[] = [];
    for (const item of record.favoriteGenres) {
      if (typeof item !== "string" || !ALLOWED_GENRES.has(item)) {
        return { ok: false, error: `Unsupported genre: ${String(item)}` };
      }
      if (!deduped.includes(item)) deduped.push(item);
    }
    if (deduped.length > 11) {
      return { ok: false, error: "Too many favorite genres selected." };
    }
    patch.favoriteGenres = deduped;
  }

  if ("preferences" in record) {
    if (
      !record.preferences ||
      typeof record.preferences !== "object" ||
      Array.isArray(record.preferences)
    ) {
      return { ok: false, error: "preferences must be an object." };
    }
    const prefRecord = record.preferences as Record<string, unknown>;
    for (const key of Object.keys(prefRecord)) {
      if (!ALLOWED_PREFERENCE_KEYS.has(key)) {
        return {
          ok: false,
          error: `Preference field "${key}" is not allowed.`,
        };
      }
    }

    const prefs: Partial<UserProfilePreferences> = {};

    for (const langField of [
      "interfaceLanguage",
      "readingLanguage",
      "narrationLanguage",
    ] as const) {
      if (langField in prefRecord) {
        const raw = prefRecord[langField];
        const resolved = typeof raw === "string" ? resolveLanguageCode(raw) : null;
        if (!resolved) {
          return { ok: false, error: `Invalid ${langField}.` };
        }
        prefs[langField] = resolved;
      }
    }

    if ("voiceLanguage" in prefRecord) {
      const raw = prefRecord.voiceLanguage;
      if (raw === "auto") {
        prefs.voiceLanguage = "auto";
      } else {
        const resolved = typeof raw === "string" ? resolveLanguageCode(raw) : null;
        if (!resolved) {
          return { ok: false, error: "Invalid voiceLanguage." };
        }
        prefs.voiceLanguage = resolved;
      }
    }

    if ("adaptiveMode" in prefRecord) {
      if (
        typeof prefRecord.adaptiveMode !== "string" ||
        !ALLOWED_ADAPTIVE_MODES.has(prefRecord.adaptiveMode)
      ) {
        return { ok: false, error: "Invalid adaptiveMode." };
      }
      prefs.adaptiveMode = prefRecord.adaptiveMode;
    }

    if ("dailyPageGoal" in prefRecord) {
      const goal = prefRecord.dailyPageGoal;
      if (typeof goal !== "number" || !Number.isInteger(goal) || goal < 1 || goal > 500) {
        return {
          ok: false,
          error: "dailyPageGoal must be an integer between 1 and 500.",
        };
      }
      prefs.dailyPageGoal = goal;
    }

    if ("theme" in prefRecord) {
      if (
        typeof prefRecord.theme !== "string" ||
        !ALLOWED_THEMES.has(prefRecord.theme)
      ) {
        return { ok: false, error: "Invalid theme." };
      }
      prefs.theme = prefRecord.theme as UserProfilePreferences["theme"];
    }

    patch.preferences = prefs;
  }

  return { ok: true, data: patch };
}
