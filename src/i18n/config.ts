/**
 * Localization config — add new languages or currencies here.
 * Currency rates are relative to EUR (the base currency in pricing.ts).
 * The three checkout currencies use the same fixed rates as the server.
 */
import { centsPerEuro } from "../../supabase/functions/_shared/payments";

export type LanguageCode = "en" | "fr" | "de" | "es";
export type CurrencyCode = "EUR" | "USD" | "GBP" | "CHF" | "CAD" | "AUD";

export interface Language {
  code: LanguageCode;
  label: string; // native name
  flag: string;  // emoji
  /** BCP-47 locale used by Intl.NumberFormat for number/currency formatting. */
  intlLocale: string;
}

export interface Currency {
  code: CurrencyCode;
  symbol: string;
  /** Multiplier vs base EUR. 1 EUR × rate = price in this currency. */
  rate: number;
}

export const LANGUAGES: Language[] = [
  { code: "en", label: "English",  flag: "🇬🇧", intlLocale: "en-GB" },
  { code: "fr", label: "Français", flag: "🇫🇷", intlLocale: "fr-FR" },
  { code: "de", label: "Deutsch",  flag: "🇩🇪", intlLocale: "de-DE" },
  { code: "es", label: "Español",  flag: "🇪🇸", intlLocale: "es-ES" },
];

export const CURRENCIES: Currency[] = [
  { code: "EUR", symbol: "€",  rate: centsPerEuro.EUR / 100 },
  { code: "USD", symbol: "$",  rate: centsPerEuro.USD / 100 },
  { code: "GBP", symbol: "£",  rate: 0.85 },
  { code: "CHF", symbol: "Fr", rate: 0.96 },
  { code: "CAD", symbol: "C$", rate: centsPerEuro.CAD / 100 },
  { code: "AUD", symbol: "A$", rate: 1.65 },
];

export const DEFAULT_LANGUAGE: LanguageCode = "en";
export const DEFAULT_CURRENCY: CurrencyCode = "EUR";

/** Suggested currency for a language (used on first visit). */
export const LANG_TO_CURRENCY: Record<LanguageCode, CurrencyCode> = {
  en: "EUR",
  fr: "EUR",
  de: "EUR",
  es: "EUR",
};
