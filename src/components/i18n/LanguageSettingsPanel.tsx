"use client";

import { Languages } from "lucide-react";
import { useI18n } from "./I18nProvider";
import { LanguageSelector } from "./LanguageSelector";
import { isChatSupported, isNarrationSupported } from "@/lib/i18n/language-capabilities";
import type { LanguagePreferences, PageLightLanguageCode } from "@/lib/i18n/types";

interface LanguageSettingsPanelProps {
  preferences: LanguagePreferences;
  onChange: (next: LanguagePreferences) => void;
}

const FULL_UI_LOCALES = new Set<PageLightLanguageCode>([
  "en-IN",
  "hi-IN",
  "te-IN",
  "ta-IN",
  "bn-IN",
  "ur-IN",
]);

export function LanguageSettingsPanel({
  preferences,
  onChange,
}: LanguageSettingsPanelProps) {
  const { dict } = useI18n();
  const chatDirect = isChatSupported(preferences.aiResponseLanguage);
  const narrationNative = isNarrationSupported(preferences.narrationLanguage);
  const hasFullUiCoverage = FULL_UI_LOCALES.has(preferences.appLanguage);

  return (
    <div className="space-y-4 border-t border-[var(--pl-border)] pt-4">
      <div className="flex items-center gap-2">
        <Languages className="h-4 w-4 text-[var(--pl-accent)]" aria-hidden="true" />
        <h3 className="text-sm font-semibold text-[var(--pl-fg)]">
          {dict.settings.languageSettings}
        </h3>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <LanguageSelector
            id="lang-pref-app"
            label="Interface Language"
            value={preferences.appLanguage}
            searchPlaceholder={dict.settings.searchLanguagePlaceholder}
            onChange={(code) =>
              onChange({
                ...preferences,
                appLanguage: code as PageLightLanguageCode,
              })
            }
          />
          <p className="mt-1 text-[11px] text-[var(--pl-muted)]">
            Changes PageLight&apos;s menus and controls. Does not translate your book.
          </p>
          {!hasFullUiCoverage && (
            <p className="mt-0.5 text-[10px] font-medium text-[var(--pl-accent)]">
              Primary UI localized · English fallback used for secondary labels.
            </p>
          )}
        </div>

        <div>
          <LanguageSelector
            id="lang-pref-ai"
            label="Reading & Explanation Language"
            value={preferences.aiResponseLanguage}
            capability="chat"
            supportedBadgeLabel={dict.settings.directChatBadge}
            unsupportedBadgeLabel={dict.settings.translatedChatBadge}
            searchPlaceholder={dict.settings.searchLanguagePlaceholder}
            onChange={(code) =>
              onChange({
                ...preferences,
                aiResponseLanguage: code as PageLightLanguageCode,
              })
            }
          />
          <p className="mt-1 text-[11px] text-[var(--pl-muted)]">
            Controls the language used for AI explanations and translated reading content (
            {chatDirect ? dict.settings.directChatBadge : dict.settings.translatedChatBadge}
            ).
          </p>
        </div>

        <div>
          <LanguageSelector
            id="lang-pref-voice"
            label={dict.settings.voiceInputLanguage}
            value={preferences.voiceInputLanguage}
            includeAuto
            autoLabel={dict.settings.autoDetect}
            capability="speech"
            searchPlaceholder={dict.settings.searchLanguagePlaceholder}
            onChange={(code) =>
              onChange({
                ...preferences,
                voiceInputLanguage: code as "auto" | PageLightLanguageCode,
              })
            }
          />
        </div>

        <div>
          <LanguageSelector
            id="lang-pref-narration"
            label={dict.settings.narrationLanguage}
            value={preferences.narrationLanguage}
            capability="narration"
            supportedBadgeLabel={dict.settings.nativeVoiceBadge}
            searchPlaceholder={dict.settings.searchLanguagePlaceholder}
            onChange={(code) =>
              onChange({
                ...preferences,
                narrationLanguage: code as PageLightLanguageCode,
              })
            }
          />
          <p className="mt-1 text-[11px] text-[var(--pl-muted)]">
            {narrationNative
              ? dict.settings.nativeVoiceBadge
              : dict.settings.englishVoiceFallbackBadge}
          </p>
        </div>
      </div>
    </div>
  );
}
