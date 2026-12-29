import { defineLocale } from "./merge";

export const saIN = defineLocale({
  common: { tagline: "प्रत्येकं पृष्ठम्, एका नवा सम्भावना।", loading: "लोड् भवति...", close: "पिदधातु", cancel: "निरस्यतु", save: "रक्षतु", delete: "विलोपयतु", search: "अन्विष्यतु" },
  nav: { explore: "अन्वेषणम्", myBooks: "मम पुस्तकानि", aiAssistant: "AI सहायकः", themeLabel: "पठन-विषयः", languageLabel: "अनुप्रयोग-भाषा" },
  hero: { badge: "Sarvam AI चालितम् · २२ भारतीयभाषाः + आङ्ग्लभाषा", title: "यत् पठति तत् स्वभाषया अवगच्छतु।", cards: { availableNow: "अधुना उपलब्धम्" } },
  library: { title: "मम पुस्तकानि", allBooks: "सर्वाणि पुस्तकानि", collections: "सङ्ग्रहाः", wishlist: "इच्छासूची", archived: "सङ्ग्रहीतम्", continueReading: "पठनम् अनुवर्तताम्" },
  settings: { languageSettings: "भाषा-विन्यासः", appLanguage: "अनुप्रयोग-भाषा", aiResponseLanguage: "AI उत्तर-भाषा", voiceInputLanguage: "ध्वनि-निवेश-भाषा", narrationLanguage: "श्रव्य-भाषा", autoDetect: "स्वयं अभिज्ञानम्" },
  voice: { listenInEnglish: "आङ्ग्लभाषया शृणोतु", nativeNarrationUnsupported: "अस्याः भाषायाः कृते मूल-श्रव्यम् अधुना न उपलब्धम्। किम् आङ्ग्लानुवादं श्रोतुम् इच्छति?" },
});
