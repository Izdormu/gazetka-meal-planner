import { plDictionary } from "./pl";
import type { Dictionary, Locale } from "./types";
import { uaDictionary } from "./ua";

export const LANGUAGE_COOKIE_NAME = "gazetka_lang";
export const DEFAULT_LOCALE: Locale = "pl";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

const dictionaries: Record<Locale, Dictionary> = {
  pl: plDictionary,
  ua: uaDictionary,
};

export function normalizeLocale(raw: string | null | undefined): Locale {
  if (!raw) return DEFAULT_LOCALE;
  const lowered = raw.trim().toLowerCase();
  if (lowered === "ua" || lowered === "uk") {
    return "ua";
  }
  return "pl";
}

export function getDictionary(locale: Locale = DEFAULT_LOCALE): Dictionary {
  return dictionaries[locale] ?? plDictionary;
}

/**
 * Returns localized singular/plural day unit:
 * PL: 1 dzień, 2–7 dni
 * UA: 1 день, 2–4 дні, 5–7 днів
 */
export function getDaysUnit(days: number, locale: Locale = DEFAULT_LOCALE): string {
  const n = Math.abs(Math.round(days));
  if (locale === "ua") {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return "день";
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "дні";
    return "днів";
  }
  return n === 1 ? "dzień" : "dni";
}

export function formatDaysCount(
  days: number,
  locale: Locale = DEFAULT_LOCALE
): string {
  return `${days} ${getDaysUnit(days, locale)}`;
}

export function persistLocaleCookieClient(locale: Locale): void {
  if (typeof document === "undefined") {
    return;
  }
  document.cookie = `${LANGUAGE_COOKIE_NAME}=${locale}; Path=/; Max-Age=${ONE_YEAR_SECONDS}; SameSite=Lax`;
}

export function readLocaleCookieClient(): Locale | null {
  if (typeof document === "undefined") {
    return null;
  }
  const match = document.cookie.match(
    new RegExp(`(?:^|;\\s*)${LANGUAGE_COOKIE_NAME}=([^;]+)`)
  );
  if (!match?.[1]) {
    return null;
  }
  return normalizeLocale(decodeURIComponent(match[1]));
}

export type { Dictionary, Locale };
