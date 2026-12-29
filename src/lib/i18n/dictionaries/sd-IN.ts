import { defineLocale } from "./merge";

export const sdIN = defineLocale({
  common: { tagline: "هر صفحو، هڪ نئون امڪان.", loading: "لوڊ ٿي رهيو آهي...", close: "بند ڪريو", cancel: "رد ڪريو", save: "محفوظ ڪريو", delete: "ختم ڪريو", search: "ڳوليو" },
  nav: { explore: "ڳولا", myBooks: "منهنجا ڪتاب", aiAssistant: "AI مددگار", themeLabel: "پڙهڻ جو موضوع", languageLabel: "ايپ ٻولي" },
  hero: { badge: "Sarvam AI پاران · 22 هندستاني ٻوليون + انگريزي", title: "جيڪو توهان پڙهو ٿا، اهو پنهنجي ٻوليءَ ۾ سمجهو.", cards: { availableNow: "هاڻي دستياب" } },
  library: { title: "منهنجا ڪتاب", allBooks: "سڀ ڪتاب", collections: "مجموعا", wishlist: "خواهش جي فهرست", archived: "محفوظ ٿيل", continueReading: "پڙهڻ جاري رکو" },
  settings: { languageSettings: "ٻوليءَ جون سيٽنگون", appLanguage: "ايپ ٻولي", aiResponseLanguage: "AI جواب جي ٻولي", voiceInputLanguage: "آواز انپٽ ٻولي", narrationLanguage: "آڊيو ٻولي", autoDetect: "خودڪار سڃاڻپ" },
  voice: { listenInEnglish: "انگريزيءَ ۾ ٻڌو", nativeNarrationUnsupported: "هن ٻوليءَ لاءِ مقامي آڊيو في الحال دستياب ناهي. ڇا انگريزي ترجمو ٻڌڻ چاهيو ٿا؟" },
});
