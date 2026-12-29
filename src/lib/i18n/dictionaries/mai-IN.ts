import { defineLocale } from "./merge";

export const maiIN = defineLocale({
  common: { tagline: "हर पन्ना, एक नव संभावना।", loading: "लोड भ रहल अछि...", close: "बंद करू", cancel: "रद्द करू", save: "सहेजू", delete: "मेटाउ", search: "खोजू" },
  nav: { explore: "खोजू", myBooks: "हमर किताब", aiAssistant: "AI सहायक", themeLabel: "पढ़बाक थीम", languageLabel: "ऐप भाषा" },
  hero: { badge: "Sarvam AI द्वारा संचालित · २२ भारतीय भाषा + अंग्रेजी", title: "जे किछु पढ़ैत छी, से अपन भाषा मे बुझू।", cards: { availableNow: "एखन उपलब्ध" } },
  library: { title: "हमर किताब", allBooks: "सभ किताब", collections: "संग्रह", wishlist: "पसंद सूची", archived: "संग्रहित", continueReading: "पढ़ब जारी राखू" },
  settings: { languageSettings: "भाषा सेटिंग्स", appLanguage: "ऐप भाषा", aiResponseLanguage: "AI उत्तर भाषा", voiceInputLanguage: "आवाज इनपुट भाषा", narrationLanguage: "ऑडियो भाषा", autoDetect: "स्वतः पहचान" },
  voice: { listenInEnglish: "अंग्रेजी मे सुनू", nativeNarrationUnsupported: "एहि भाषाक लेल मूल ऑडियो उपलब्ध नहि अछि। की अंग्रेजी अनुवाद सुनब?" },
});
