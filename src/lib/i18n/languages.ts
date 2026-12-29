import type {
  IndianLanguageCode,
  LanguageEntry,
  PageLightLanguageCode,
} from "./types";

export const DIRECT_CHAT_AND_NARRATION_CODES = new Set<PageLightLanguageCode>([
  "en-IN",
  "hi-IN",
  "bn-IN",
  "gu-IN",
  "kn-IN",
  "ml-IN",
  "mr-IN",
  "od-IN",
  "pa-IN",
  "ta-IN",
  "te-IN",
]);

export const INDIAN_LANGUAGES: readonly LanguageEntry[] = [
  {
    code: "as-IN",
    englishName: "Assamese",
    nativeName: "অসমীয়া",
    direction: "ltr",
    isIndianLanguage: true,
    speechInputSupported: true,
    translationSupported: true,
    directChatSupported: false,
    nativeNarrationSupported: false,
  },
  {
    code: "bn-IN",
    englishName: "Bengali",
    nativeName: "বাংলা",
    direction: "ltr",
    isIndianLanguage: true,
    speechInputSupported: true,
    translationSupported: true,
    directChatSupported: true,
    nativeNarrationSupported: true,
  },
  {
    code: "brx-IN",
    englishName: "Bodo",
    nativeName: "बड़ो",
    direction: "ltr",
    isIndianLanguage: true,
    speechInputSupported: true,
    translationSupported: true,
    directChatSupported: false,
    nativeNarrationSupported: false,
  },
  {
    code: "doi-IN",
    englishName: "Dogri",
    nativeName: "डोगरी",
    direction: "ltr",
    isIndianLanguage: true,
    speechInputSupported: true,
    translationSupported: true,
    directChatSupported: false,
    nativeNarrationSupported: false,
  },
  {
    code: "gu-IN",
    englishName: "Gujarati",
    nativeName: "ગુજરાતી",
    direction: "ltr",
    isIndianLanguage: true,
    speechInputSupported: true,
    translationSupported: true,
    directChatSupported: true,
    nativeNarrationSupported: true,
  },
  {
    code: "hi-IN",
    englishName: "Hindi",
    nativeName: "हिन्दी",
    direction: "ltr",
    isIndianLanguage: true,
    speechInputSupported: true,
    translationSupported: true,
    directChatSupported: true,
    nativeNarrationSupported: true,
  },
  {
    code: "kn-IN",
    englishName: "Kannada",
    nativeName: "ಕನ್ನಡ",
    direction: "ltr",
    isIndianLanguage: true,
    speechInputSupported: true,
    translationSupported: true,
    directChatSupported: true,
    nativeNarrationSupported: true,
  },
  {
    code: "ks-IN",
    englishName: "Kashmiri",
    nativeName: "کٲشُر",
    direction: "rtl",
    isIndianLanguage: true,
    speechInputSupported: true,
    translationSupported: true,
    directChatSupported: false,
    nativeNarrationSupported: false,
  },
  {
    code: "kok-IN",
    englishName: "Konkani",
    nativeName: "कोंकणी",
    direction: "ltr",
    isIndianLanguage: true,
    speechInputSupported: true,
    translationSupported: true,
    directChatSupported: false,
    nativeNarrationSupported: false,
  },
  {
    code: "mai-IN",
    englishName: "Maithili",
    nativeName: "मैथिली",
    direction: "ltr",
    isIndianLanguage: true,
    speechInputSupported: true,
    translationSupported: true,
    directChatSupported: false,
    nativeNarrationSupported: false,
  },
  {
    code: "ml-IN",
    englishName: "Malayalam",
    nativeName: "മലയാളം",
    direction: "ltr",
    isIndianLanguage: true,
    speechInputSupported: true,
    translationSupported: true,
    directChatSupported: true,
    nativeNarrationSupported: true,
  },
  {
    code: "mni-IN",
    englishName: "Manipuri",
    nativeName: "মৈতৈলোন্",
    direction: "ltr",
    isIndianLanguage: true,
    speechInputSupported: true,
    translationSupported: true,
    directChatSupported: false,
    nativeNarrationSupported: false,
  },
  {
    code: "mr-IN",
    englishName: "Marathi",
    nativeName: "मराठी",
    direction: "ltr",
    isIndianLanguage: true,
    speechInputSupported: true,
    translationSupported: true,
    directChatSupported: true,
    nativeNarrationSupported: true,
  },
  {
    code: "ne-IN",
    englishName: "Nepali",
    nativeName: "नेपाली",
    direction: "ltr",
    isIndianLanguage: true,
    speechInputSupported: true,
    translationSupported: true,
    directChatSupported: false,
    nativeNarrationSupported: false,
  },
  {
    code: "od-IN",
    englishName: "Odia",
    nativeName: "ଓଡ଼ିଆ",
    direction: "ltr",
    isIndianLanguage: true,
    speechInputSupported: true,
    translationSupported: true,
    directChatSupported: true,
    nativeNarrationSupported: true,
  },
  {
    code: "pa-IN",
    englishName: "Punjabi",
    nativeName: "ਪੰਜਾਬੀ",
    direction: "ltr",
    isIndianLanguage: true,
    speechInputSupported: true,
    translationSupported: true,
    directChatSupported: true,
    nativeNarrationSupported: true,
  },
  {
    code: "sa-IN",
    englishName: "Sanskrit",
    nativeName: "संस्कृतम्",
    direction: "ltr",
    isIndianLanguage: true,
    speechInputSupported: true,
    translationSupported: true,
    directChatSupported: false,
    nativeNarrationSupported: false,
  },
  {
    code: "sat-IN",
    englishName: "Santali",
    nativeName: "ᱥᱟᱱᱛᱟᱲᱤ",
    direction: "ltr",
    isIndianLanguage: true,
    speechInputSupported: true,
    translationSupported: true,
    directChatSupported: false,
    nativeNarrationSupported: false,
  },
  {
    code: "sd-IN",
    englishName: "Sindhi",
    nativeName: "سنڌي",
    direction: "rtl",
    isIndianLanguage: true,
    speechInputSupported: true,
    translationSupported: true,
    directChatSupported: false,
    nativeNarrationSupported: false,
  },
  {
    code: "ta-IN",
    englishName: "Tamil",
    nativeName: "தமிழ்",
    direction: "ltr",
    isIndianLanguage: true,
    speechInputSupported: true,
    translationSupported: true,
    directChatSupported: true,
    nativeNarrationSupported: true,
  },
  {
    code: "te-IN",
    englishName: "Telugu",
    nativeName: "తెలుగు",
    direction: "ltr",
    isIndianLanguage: true,
    speechInputSupported: true,
    translationSupported: true,
    directChatSupported: true,
    nativeNarrationSupported: true,
  },
  {
    code: "ur-IN",
    englishName: "Urdu",
    nativeName: "اردو",
    direction: "rtl",
    isIndianLanguage: true,
    speechInputSupported: true,
    translationSupported: true,
    directChatSupported: false,
    nativeNarrationSupported: false,
  },
];

export const ENGLISH_LANGUAGE: LanguageEntry = {
  code: "en-IN",
  englishName: "English",
  nativeName: "English",
  direction: "ltr",
  isIndianLanguage: false,
  speechInputSupported: true,
  translationSupported: true,
  directChatSupported: true,
  nativeNarrationSupported: true,
};

export const ALL_SUPPORTED_LANGUAGES: readonly LanguageEntry[] = [
  ENGLISH_LANGUAGE,
  ...INDIAN_LANGUAGES,
];

export const INDIAN_LANGUAGE_CODES: readonly IndianLanguageCode[] =
  INDIAN_LANGUAGES.map((lang) => lang.code as IndianLanguageCode);

export const ALL_LANGUAGE_CODES: readonly PageLightLanguageCode[] =
  ALL_SUPPORTED_LANGUAGES.map((lang) => lang.code);

const LANGUAGE_MAP = new Map<PageLightLanguageCode, LanguageEntry>(
  ALL_SUPPORTED_LANGUAGES.map((lang) => [lang.code, lang])
);

const LEGACY_NAME_MAP = new Map<string, PageLightLanguageCode>([
  ["english", "en-IN"],
  ["telugu", "te-IN"],
  ...ALL_SUPPORTED_LANGUAGES.map(
    (lang) =>
      [lang.englishName.toLowerCase(), lang.code] as [
        string,
        PageLightLanguageCode,
      ]
  ),
  ...ALL_SUPPORTED_LANGUAGES.map(
    (lang) =>
      [lang.code.toLowerCase(), lang.code] as [string, PageLightLanguageCode]
  ),
]);

export function getLanguageEntry(
  code: string | null | undefined
): LanguageEntry | undefined {
  if (!code) return undefined;
  const resolved = resolveLanguageCode(code);
  return resolved ? LANGUAGE_MAP.get(resolved) : undefined;
}

export function resolveLanguageCode(
  input: string | null | undefined
): PageLightLanguageCode | null {
  if (!input || typeof input !== "string") return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  return LEGACY_NAME_MAP.get(trimmed.toLowerCase()) ?? null;
}

export function getLanguageDisplayName(code: PageLightLanguageCode): string {
  const entry = LANGUAGE_MAP.get(code);
  if (!entry) return code;
  return entry.nativeName === entry.englishName
    ? entry.englishName
    : `${entry.englishName} (${entry.nativeName})`;
}
