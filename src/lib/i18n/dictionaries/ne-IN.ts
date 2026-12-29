import { defineLocale } from "./merge";

export const neIN = defineLocale({
  common: { tagline: "हरेक पाना, एक नयाँ सम्भावना।", loading: "लोड हुँदैछ...", close: "बन्द गर्नुहोस्", cancel: "रद्द गर्नुहोस्", save: "सुरक्षित गर्नुहोस्", delete: "मेटाउनुहोस्", search: "खोज्नुहोस्" },
  nav: { explore: "अन्वेषण", myBooks: "मेरा पुस्तकहरू", aiAssistant: "AI सहायक", themeLabel: "पढ्ने थिम", languageLabel: "एप भाषा" },
  hero: { badge: "Sarvam AI द्वारा सञ्चालित · २२ भारतीय भाषा + अंग्रेजी", title: "तपाईंले पढ्नुभएको हरेक पाना आफ्नै भाषामा बुझ्नुहोस्।", cards: { availableNow: "अहिले उपलब्ध" } },
  library: { title: "मेरा पुस्तकहरू", allBooks: "सबै पुस्तकहरू", collections: "संग्रह", wishlist: "इच्छा सूची", archived: "संग्रहित", continueReading: "पढ्न जारी राख्नुहोस्" },
  settings: { languageSettings: "भाषा सेटिङहरू", appLanguage: "एप्लिकेसन भाषा", aiResponseLanguage: "AI उत्तर भाषा", voiceInputLanguage: "आवाज इनपुट भाषा", narrationLanguage: "अडियो भाषा", autoDetect: "स्वचालित पहिचान" },
  voice: { listenInEnglish: "अंग्रेजीमा सुन्नुहोस्", nativeNarrationUnsupported: "यस भाषाको लागि मूल अडियो हाल उपलब्ध छैन। के अंग्रेजी अनुवाद सुन्न चाहनुहुन्छ?" },
});
