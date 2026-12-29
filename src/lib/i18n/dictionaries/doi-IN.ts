import { defineLocale } from "./merge";

export const doiIN = defineLocale({
  common: { tagline: "हर पन्ना, इक नमीं संभावना।", loading: "लोड होआ करदा ऐ...", close: "बंद करो", cancel: "रद्द करो", save: "सहेजो", delete: "हटाओ", search: "खोजो" },
  nav: { explore: "खोजो", myBooks: "मेरियां कताबां", aiAssistant: "AI मददगार", themeLabel: "पढ़ने दी थीम", languageLabel: "ऐप भाषा" },
  hero: { badge: "Sarvam AI द्वारा संचालित · २२ भारतीय भाषां + अंग्रेजी", title: "जो तुस पढ़दे ओ, उस्सी अपनी भाषा च समझो।", cards: { availableNow: "हुनें उपलब्ध" } },
  library: { title: "मेरियां कताबां", allBooks: "सारियां कताबां", collections: "संग्रह", wishlist: "विशलिस्ट", archived: "आर्काइव", continueReading: "पढ़ना जारी रक्खो" },
  settings: { languageSettings: "भाषा सेटिंग्ज", appLanguage: "ऐप भाषा", aiResponseLanguage: "AI जवाब भाषा", voiceInputLanguage: "आवाज़ इनपुट भाषा", narrationLanguage: "ऑडियो भाषा", autoDetect: "अपने आप पहचानो" },
  voice: { listenInEnglish: "अंग्रेजी च सुणो", nativeNarrationUnsupported: "इस भाषा लेई मूल ऑडियो उपलब्ध नेईं ऐ। के अंग्रेजी अनुवाद सुणना चाहंदे ओ?" },
});
