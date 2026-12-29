import { defineLocale } from "./merge";

export const asIN = defineLocale({
  common: {
    tagline: "প্ৰতিটো পৃষ্ঠা, এক নতুন সম্ভাৱনা।",
    loading: "ল’ড হৈ আছে...",
    close: "বন্ধ কৰক",
    cancel: "বাতিল কৰক",
    save: "সংৰক্ষণ কৰক",
    delete: "মচক",
    copy: "কপি কৰক",
    copied: "কপি হ’ল",
    clear: "পৰিষ্কাৰ কৰক",
    retry: "পুনৰ চেষ্টা কৰক",
    search: "সন্ধান কৰক",
  },
  nav: { explore: "অন্বেষণ", myBooks: "মোৰ কিতাপ", aiAssistant: "AI সহায়ক", themeLabel: "পঢ়াৰ থিম", languageLabel: "এপ্ ভাষা" },
  hero: {
    badge: "Sarvam AI দ্বাৰা চালিত · ২২টা ভাৰতীয় ভাষা + ইংৰাজী",
    title: "আপুনি পঢ়া প্ৰতিটো পৃষ্ঠা আপোনাৰ নিজৰ ভাষাত বুজি লওক।",
    cards: { availableNow: "এতিয়া উপলব্ধ" },
  },
  library: { title: "মোৰ কিতাপ", allBooks: "সকলো কিতাপ", collections: "সংগ্ৰহ", wishlist: "পছন্দৰ তালিকা", archived: "আৰ্কাইভ", continueReading: "পঢ়া অব্যাহত ৰাখক" },
  reader: { backToLibrary: "মোৰ কিতাপলৈ উভতি যাওক", previousPage: "পূৰ্বৱৰ্তী", nextPage: "পৰৱৰ্তী", askAiAboutSelection: "PageLight AI-ক সোধক", translateSelection: "অনুবাদ কৰক", translatePage: "পৃষ্ঠা অনুবাদ কৰক" },
  settings: { readingSettings: "পঢ়া আৰু ভাষাৰ ছেটিংছ", languageSettings: "ভাষাৰ ছেটিংছ", appLanguage: "এপ্পৰ ভাষা", aiResponseLanguage: "AI উত্তৰৰ ভাষা", voiceInputLanguage: "ভইচ ইনপুট ভাষা", narrationLanguage: "অডিঅ’ ভাষা", autoDetect: "স্বয়ংক্ৰিয় চিনাক্তকৰণ" },
  voice: { askWithVoiceButton: "কণ্ঠৰে সোধক", listenInEnglish: "ইংৰাজীত শুনক", nativeNarrationUnsupported: "এই ভাষাটোৰ বাবে স্থানীয় অডিঅ’ বৰ্তমান উপলব্ধ নহয়। ইংৰাজী অনুবাদ শুনিবনে?" },
});
