"use client";

import { createContext, useContext } from "react";
import { getDictionary } from "@/lib/i18n";
import { getLanguageDirection } from "@/lib/i18n/language-capabilities";
import type {
  LanguagePreferences,
  LocaleDictionary,
  PageLightLanguageCode,
} from "@/lib/i18n/types";
import { DEFAULT_LANGUAGE_PREFERENCES } from "@/lib/books/language-preferences";

interface I18nContextValue {
  languagePreferences: LanguagePreferences;
  updateLanguagePreferences: (next: LanguagePreferences) => void;
  dict: LocaleDictionary;
  direction: "ltr" | "rtl";
}

const I18nContext = createContext<I18nContextValue>({
  languagePreferences: DEFAULT_LANGUAGE_PREFERENCES,
  updateLanguagePreferences: () => {},
  dict: getDictionary("en-IN"),
  direction: "ltr",
});

export function I18nProvider({
  languagePreferences,
  onChangeLanguagePreferences,
  children,
}: {
  languagePreferences: LanguagePreferences;
  onChangeLanguagePreferences: (next: LanguagePreferences) => void;
  children: React.ReactNode;
}) {
  const dict = getDictionary(languagePreferences.appLanguage);
  const direction = getLanguageDirection(languagePreferences.appLanguage);

  return (
    <I18nContext.Provider
      value={{
        languagePreferences,
        updateLanguagePreferences: onChangeLanguagePreferences,
        dict,
        direction,
      }}
    >
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}

export function getAppLanguageCode(prefs: LanguagePreferences): PageLightLanguageCode {
  return prefs.appLanguage;
}
