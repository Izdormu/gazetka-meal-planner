import { plDictionary } from "./pl";
import type { Dictionary, Locale } from "./types";

export const DEFAULT_LOCALE: Locale = "pl";

const dictionaries: Record<Locale, Dictionary> = {
  pl: plDictionary,
  // Ukrainian ('uk') falls back to Polish until translated in a future sprint.
  uk: plDictionary,
};

export function getDictionary(locale: Locale = DEFAULT_LOCALE): Dictionary {
  return dictionaries[locale] ?? plDictionary;
}

export type { Dictionary, Locale };
