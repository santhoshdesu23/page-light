export type TextDirection = "ltr" | "rtl";

export type IndianLanguageCode =
  | "as-IN"
  | "bn-IN"
  | "brx-IN"
  | "doi-IN"
  | "gu-IN"
  | "hi-IN"
  | "kn-IN"
  | "ks-IN"
  | "kok-IN"
  | "mai-IN"
  | "ml-IN"
  | "mni-IN"
  | "mr-IN"
  | "ne-IN"
  | "od-IN"
  | "pa-IN"
  | "sa-IN"
  | "sat-IN"
  | "sd-IN"
  | "ta-IN"
  | "te-IN"
  | "ur-IN";

export type PageLightLanguageCode = "en-IN" | IndianLanguageCode;

export interface LanguageEntry {
  code: PageLightLanguageCode;
  englishName: string;
  nativeName: string;
  direction: TextDirection;
  isIndianLanguage: boolean;
  speechInputSupported: boolean;
  translationSupported: boolean;
  directChatSupported: boolean;
  nativeNarrationSupported: boolean;
}

export interface LanguagePreferences {
  appLanguage: PageLightLanguageCode;
  aiResponseLanguage: PageLightLanguageCode;
  voiceInputLanguage: "auto" | PageLightLanguageCode;
  narrationLanguage: PageLightLanguageCode;
}

export type LocaleDictionary = {
  common: {
    appName: string;
    tagline: string;
    loading: string;
    close: string;
    cancel: string;
    save: string;
    delete: string;
    copy: string;
    copied: string;
    clear: string;
    retry: string;
    search: string;
    englishFallbackNotice: string;
  };
  nav: {
    explore: string;
    myBooks: string;
    aiAssistant: string;
    themeLabel: string;
    languageLabel: string;
  };
  hero: {
    badge: string;
    title: string;
    subtitle: string;
    cards: {
      aiTitle: string;
      aiDesc: string;
      aiAction: string;
      exploreTitle: string;
      exploreDesc: string;
      exploreAction: string;
      audioTitle: string;
      audioDesc: string;
      audioAction: string;
      readerTitle: string;
      readerDesc: string;
      readerAction: string;
      availableNow: string;
    };
  };
  upload: {
    title: string;
    subtitle: string;
    dropPrompt: string;
    dropHint: string;
    browseFiles: string;
    processing: string;
    openInReader: string;
    remove: string;
  };
  library: {
    title: string;
    subtitle: string;
    allBooks: string;
    collections: string;
    wishlist: string;
    archived: string;
    emptyTitle: string;
    emptySubtitle: string;
    continueReading: string;
    openBook: string;
    archiveBook: string;
    restoreBook: string;
    deleteForever: string;
    pageProgress: string;
    bookmarksCount: string;
  };
  explore: {
    title: string;
    subtitle: string;
    chooseInterests: string;
    resetInterests: string;
    recommendedForYou: string;
    popularGenres: string;
    quickReads: string;
    exploreAll: string;
    searchPlaceholder: string;
    clearFilters: string;
    noMatches: string;
    readStory: string;
    addToMyBooks: string;
    addedToLibrary: string;
    saveToWishlist: string;
    savedInWishlist: string;
  };
  reader: {
    backToLibrary: string;
    previousPage: string;
    nextPage: string;
    pageOf: string;
    markAsRead: string;
    markedAsRead: string;
    bookmarkPage: string;
    bookmarked: string;
    askAiAboutSelection: string;
    translateSelection: string;
    translatePage: string;
    settings: string;
    companion: string;
    originalText: string;
    translatedText: string;
    translating: string;
    targetLanguage: string;
    copyTranslation: string;
    translationError: string;
  };
  settings: {
    readingSettings: string;
    fontSize: string;
    lineSpacing: string;
    theme: string;
    themes: {
      paper: string;
      sepia: string;
      dark: string;
      highContrast: string;
    };
    languageSettings: string;
    appLanguage: string;
    aiResponseLanguage: string;
    voiceInputLanguage: string;
    narrationLanguage: string;
    autoDetect: string;
    directChatBadge: string;
    translatedChatBadge: string;
    nativeVoiceBadge: string;
    englishVoiceFallbackBadge: string;
    searchLanguagePlaceholder: string;
  };
  assistant: {
    title: string;
    subtitle: string;
    loadSample: string;
    passageLabel: string;
    passagePlaceholder: string;
    questionLabel: string;
    questionPlaceholder: string;
    responseLanguageLabel: string;
    submitButton: string;
    submittingButton: string;
    explanationTitle: string;
    emptyExplanation: string;
    translatedPipelineNote: string;
  };
  companion: {
    title: string;
    whereYouLeftOff: string;
    summarizeSection: string;
    askYourBook: string;
    conceptsAndCharacters: string;
    readingHistory: string;
    quickSummary: string;
    detailedSummary: string;
    generateRecap: string;
    extractNotes: string;
    askBookPlaceholder: string;
    askBookButton: string;
    sourcesLabel: string;
    spoilerProtectionNote: string;
  };
  voice: {
    askWithVoiceTitle: string;
    askWithVoiceButton: string;
    stopRecording: string;
    cancelRecording: string;
    useQuestion: string;
    rerecord: string;
    transcribing: string;
    listenToPage: string;
    listenToAnswer: string;
    listenInEnglish: string;
    nativeNarrationUnsupported: string;
    play: string;
    pause: string;
    resume: string;
    stop: string;
    replay: string;
    speed: string;
  };
};
