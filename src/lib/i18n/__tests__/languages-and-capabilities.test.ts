import { describe, expect, it } from "vitest";
import { getDictionary, LOCALE_DICTIONARIES } from "../index";
import {
  getDirectChatLanguages,
  getLanguageDirection,
  getNativeNarrationLanguages,
  isChatSupported,
  isNarrationSupported,
  isSpeechInputSupported,
  isTranslationSupported,
} from "../language-capabilities";
import {
  ALL_LANGUAGE_CODES,
  ALL_SUPPORTED_LANGUAGES,
  ENGLISH_LANGUAGE,
  INDIAN_LANGUAGES,
  resolveLanguageCode,
} from "../languages";

describe("22 Indian Language Registry & Model Capabilities", () => {
  it("registers exactly 22 Indian languages plus English with no duplicate codes", () => {
    expect(INDIAN_LANGUAGES).toHaveLength(22);
    expect(ENGLISH_LANGUAGE.code).toBe("en-IN");
    expect(ALL_SUPPORTED_LANGUAGES).toHaveLength(23);

    const uniqueCodes = new Set(ALL_LANGUAGE_CODES);
    expect(uniqueCodes.size).toBe(23);
    expect(uniqueCodes.has("od-IN")).toBe(true);
  });

  it("sets RTL direction for Urdu, Kashmiri, and Sindhi and LTR for others", () => {
    expect(getLanguageDirection("ur-IN")).toBe("rtl");
    expect(getLanguageDirection("ks-IN")).toBe("rtl");
    expect(getLanguageDirection("sd-IN")).toBe("rtl");
    expect(getLanguageDirection("hi-IN")).toBe("ltr");
    expect(getLanguageDirection("te-IN")).toBe("ltr");
    expect(getLanguageDirection("en-IN")).toBe("ltr");
  });

  it("supports Saaras and Sarvam Translate for all 22 Indian languages + English", () => {
    for (const lang of ALL_SUPPORTED_LANGUAGES) {
      expect(isSpeechInputSupported(lang.code)).toBe(true);
      expect(isTranslationSupported(lang.code)).toBe(true);
    }
    expect(isSpeechInputSupported("auto")).toBe(true);
  });

  it("restricts direct Sarvam 105B chat and Bulbul narration to the 10 Indian languages + English", () => {
    const directChat = getDirectChatLanguages();
    const nativeNarration = getNativeNarrationLanguages();

    expect(directChat).toHaveLength(11);
    expect(nativeNarration).toHaveLength(11);

    const expected11 = [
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
    ];
    for (const code of expected11) {
      expect(isChatSupported(code)).toBe(true);
      expect(isNarrationSupported(code)).toBe(true);
    }

    const expectedUnsupported12 = [
      "as-IN",
      "brx-IN",
      "doi-IN",
      "ks-IN",
      "kok-IN",
      "mai-IN",
      "mni-IN",
      "ne-IN",
      "sa-IN",
      "sat-IN",
      "sd-IN",
      "ur-IN",
    ];
    for (const code of expectedUnsupported12) {
      expect(isChatSupported(code)).toBe(false);
      expect(isNarrationSupported(code)).toBe(false);
    }
  });

  it("provides dictionaries for all 23 languages with English fallback and resolves legacy names", () => {
    expect(resolveLanguageCode("English")).toBe("en-IN");
    expect(resolveLanguageCode("Telugu")).toBe("te-IN");

    for (const code of ALL_LANGUAGE_CODES) {
      const dict = LOCALE_DICTIONARIES[code];
      expect(dict).toBeDefined();
      expect(dict.nav.myBooks.length).toBeGreaterThan(0);
      expect(dict.common.appName).toBe("PageLight");
    }

    expect(getDictionary("unknown-xx").common.appName).toBe("PageLight");
  });
});
