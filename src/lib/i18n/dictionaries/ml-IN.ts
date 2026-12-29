import { defineLocale } from "./merge";

export const mlIN = defineLocale({
  common: {
    tagline: "ഓരോ പേജും, ഒരു പുതിയ സാധ്യത.",
    loading: "ലോഡ് ചെയ്യുന്നു...",
    close: "അടയ്ക്കുക",
    cancel: "റദ്ദാക്കുക",
    save: "സേവ് ചെയ്യുക",
    delete: "നീക്കം ചെയ്യുക",
    copy: "പകർത്തുക",
    copied: "പകർത്തി",
    clear: "മായ്ക്കുക",
    retry: "വീണ്ടും ശ്രമിക്കുക",
    search: "തിരയുക",
  },
  nav: {
    explore: "കണ്ടെത്തുക",
    myBooks: "എന്റെ പുസ്തകങ്ങൾ",
    aiAssistant: "AI സഹായി",
    themeLabel: "വായനാ തീം",
    languageLabel: "ആപ്പ് ഭാഷ",
  },
  hero: {
    badge: "Sarvam AI പിന്തുണയോടെ · 22 ഇന്ത്യൻ ഭാഷകൾ + ഇംഗ്ലീഷ്",
    title: "നിങ്ങൾ വായിക്കുന്ന ഓരോ പേജും നിങ്ങളുടെ ഭാഷയിൽ മനസ്സിലാക്കുക.",
    subtitle: "PageLight നിങ്ങളുടെ ബുദ്ധിമാനായ വായനാ കൂട്ടാളിയാണ്. പുസ്തകങ്ങൾ അപ്‌ലോഡ് ചെയ്യുക, കഥകൾ കണ്ടെത്തുക, ശബ്ദത്തിലൂടെയോ എഴുത്തിലൂടെയോ ചോദ്യങ്ങൾ ചോദിക്കുക, വിവർത്തനം ചെയ്യുക, കേൾക്കുക.",
    cards: {
      aiTitle: "AI ഉപയോഗിച്ച് ബുദ്ധിമുട്ടുള്ള പുസ്തകങ്ങൾ മനസ്സിലാക്കുക",
      exploreTitle: "നിങ്ങളുടെ താൽപ്പര്യത്തിന് അനുയോജ്യമായ കഥകൾ കണ്ടെത്തുക",
      audioTitle: "വായനാ ഉള്ളടക്കം കേൾക്കുക",
      readerTitle: "ബുക്ക്‌മാർക്കുകളോടെ PDF & TXT പുസ്തകങ്ങൾ വായിക്കുക",
      availableNow: "ഇപ്പോൾ ലഭ്യമാണ്",
    },
  },
  upload: { title: "നിങ്ങളുടെ അടുത്ത പുസ്തകത്തിന് ജീവൻ നൽകുക", browseFiles: "ഫയലുകൾ തിരഞ്ഞെടുക്കുക", openInReader: "റീഡറിൽ തുറക്കുക" },
  library: { title: "എന്റെ പുസ്തകങ്ങൾ", allBooks: "എല്ലാ പുസ്തകങ്ങളും", collections: "ശേഖരങ്ങൾ", wishlist: "വിഷ്‌ലിസ്റ്റ്", archived: "ആർക്കൈവ്", continueReading: "വായന തുടരുക" },
  reader: { backToLibrary: "എന്റെ പുസ്തകങ്ങളിലേക്ക് മടങ്ങുക", previousPage: "മുൻപത്തെ", nextPage: "അടുത്തത്", askAiAboutSelection: "PageLight AI-യോട് ചോദിക്കുക", translateSelection: "വിവർത്തനം ചെയ്യുക", translatePage: "പേജ് വിവർത്തനം ചെയ്യുക" },
  settings: { readingSettings: "വായനയും ഭാഷാ ക്രമീകരണങ്ങളും", languageSettings: "ഭാഷാ ക്രമീകരണങ്ങൾ", appLanguage: "ആപ്പ് ഭാഷ", aiResponseLanguage: "AI മറുപടി ഭാഷ", voiceInputLanguage: "വോയ്‌സ് ഇൻപുട്ട് ഭാഷ", narrationLanguage: "ശബ്ദ വായന ഭാഷ", autoDetect: "സ്വയം തിരിച്ചറിയുക" },
  assistant: { title: "നിങ്ങളുടെ AI വായനാ കൂട്ടാളിയോട് ചോദിക്കുക", submitButton: "Sarvam AI ഉപയോഗിച്ച് വിശദീകരിക്കുക" },
  voice: { askWithVoiceButton: "ശബ്ദത്തിൽ ചോദിക്കുക", listenToPage: "ഈ പേജ് കേൾക്കുക", listenToAnswer: "ഉത്തരം കേൾക്കുക", listenInEnglish: "ഇംഗ്ലീഷിൽ കേൾക്കുക", nativeNarrationUnsupported: "ഈ ഭാഷയിൽ തനത് ശബ്ദ വായന നിലവിൽ ലഭ്യമല്ല. ഇംഗ്ലീഷ് വിവർത്തനം കേൾക്കണോ?" },
});
