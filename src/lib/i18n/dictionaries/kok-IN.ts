import { defineLocale } from "./merge";

export const kokIN = defineLocale({
  common: { tagline: "दर एक पान, एक नवी शक्यताय.", loading: "लोड जाता...", close: "बंद करात", cancel: "रद्द करात", save: "साठयात", delete: "काडात", search: "सोदात" },
  nav: { explore: "सोदात", myBooks: "म्हजीं पुस्तकां", aiAssistant: "AI मजतगार", themeLabel: "वाचपाची थीम", languageLabel: "ॲप भास" },
  hero: { badge: "Sarvam AI आधारित · २२ भारतीय भासो + इंग्लीश", title: "तुमी वाचतात तें दर एक पान तुमच्या स्वताच्या भाशेंत समजून घेयात.", cards: { availableNow: "आतां उपलब्ध" } },
  library: { title: "म्हजीं पुस्तकां", allBooks: "सगळीं पुस्तकां", collections: "संग्रह", wishlist: "इच्छा यादी", archived: "संग्रहीत", continueReading: "वाचप चालू दवरात" },
  settings: { languageSettings: "भास सेटिंग्ज", appLanguage: "ॲप भास", aiResponseLanguage: "AI जाप भास", voiceInputLanguage: "आवाज इनपुट भास", narrationLanguage: "ऑडिओ भास", autoDetect: "आपशींच वळख" },
  voice: { listenInEnglish: "इंग्लीशींत आयकात", nativeNarrationUnsupported: "ह्या भाशे खातीर मूळ ऑडिओ सद्या उपलब्ध ना. इंग्लीश अणकार आयकूं?" },
});
