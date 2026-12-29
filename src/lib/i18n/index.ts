import type { LocaleDictionary, PageLightLanguageCode } from "./types";
import { resolveLanguageCode } from "./languages";
import { enIN } from "./dictionaries/en-IN";
import { asIN } from "./dictionaries/as-IN";
import { bnIN } from "./dictionaries/bn-IN";
import { brxIN } from "./dictionaries/brx-IN";
import { doiIN } from "./dictionaries/doi-IN";
import { guIN } from "./dictionaries/gu-IN";
import { hiIN } from "./dictionaries/hi-IN";
import { knIN } from "./dictionaries/kn-IN";
import { ksIN } from "./dictionaries/ks-IN";
import { kokIN } from "./dictionaries/kok-IN";
import { maiIN } from "./dictionaries/mai-IN";
import { mlIN } from "./dictionaries/ml-IN";
import { mniIN } from "./dictionaries/mni-IN";
import { mrIN } from "./dictionaries/mr-IN";
import { neIN } from "./dictionaries/ne-IN";
import { odIN } from "./dictionaries/od-IN";
import { paIN } from "./dictionaries/pa-IN";
import { saIN } from "./dictionaries/sa-IN";
import { satIN } from "./dictionaries/sat-IN";
import { sdIN } from "./dictionaries/sd-IN";
import { taIN } from "./dictionaries/ta-IN";
import { teIN } from "./dictionaries/te-IN";
import { urIN } from "./dictionaries/ur-IN";

export const LOCALE_DICTIONARIES: Record<PageLightLanguageCode, LocaleDictionary> = {
  "en-IN": enIN,
  "as-IN": asIN,
  "bn-IN": bnIN,
  "brx-IN": brxIN,
  "doi-IN": doiIN,
  "gu-IN": guIN,
  "hi-IN": hiIN,
  "kn-IN": knIN,
  "ks-IN": ksIN,
  "kok-IN": kokIN,
  "mai-IN": maiIN,
  "ml-IN": mlIN,
  "mni-IN": mniIN,
  "mr-IN": mrIN,
  "ne-IN": neIN,
  "od-IN": odIN,
  "pa-IN": paIN,
  "sa-IN": saIN,
  "sat-IN": satIN,
  "sd-IN": sdIN,
  "ta-IN": taIN,
  "te-IN": teIN,
  "ur-IN": urIN,
};

export function getDictionary(
  languageCode: string | null | undefined
): LocaleDictionary {
  const resolved = resolveLanguageCode(languageCode) ?? "en-IN";
  return LOCALE_DICTIONARIES[resolved] ?? enIN;
}

export function formatTemplate(
  template: string,
  values: Record<string, string | number>
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in values ? String(values[key]) : `{${key}}`
  );
}
