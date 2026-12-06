import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  CURRENCIES, LANGUAGES, DEFAULT_LANGUAGE, DEFAULT_CURRENCY, LANG_TO_CURRENCY,
  type Currency, type CurrencyCode, type Language, type LanguageCode,
} from "./config";
import { TRANSLATIONS, type Translations } from "./translations";

/* -------------------------------------------------------------------------- */
/*  Module-level singleton — shared with non-React helpers like formatEUR.    */
/* -------------------------------------------------------------------------- */
let activeLanguage: LanguageCode = DEFAULT_LANGUAGE;
let activeCurrency: CurrencyCode = DEFAULT_CURRENCY;

export function getActiveCurrency(): Currency {
  return CURRENCIES.find((c) => c.code === activeCurrency) ?? CURRENCIES[0];
}
export function getActiveLanguage(): Language {
  return LANGUAGES.find((l) => l.code === activeLanguage) ?? LANGUAGES[0];
}

/** Convert a EUR amount to the active currency and format it. */
export function formatPrice(eurAmount: number): string {
  const cur = getActiveCurrency();
  const lang = getActiveLanguage();
  const value = eurAmount * cur.rate;
  return new Intl.NumberFormat(lang.intlLocale, {
    style: "currency",
    currency: cur.code,
    maximumFractionDigits: 2,
  }).format(value);
}

/* -------------------------------------------------------------------------- */
/*  Translation lookup with dot-path + English fallback.                       */
/* -------------------------------------------------------------------------- */
function lookup(dict: unknown, path: string): string | undefined {
  const parts = path.split(".");
  let cur: unknown = dict;
  for (const p of parts) {
    if (cur && typeof cur === "object" && p in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[p];
    } else return undefined;
  }
  return typeof cur === "string" ? cur : undefined;
}

export function translate(path: string, lang: LanguageCode = activeLanguage, params?: Record<string, string | number>): string {
  const raw = lookup(TRANSLATIONS[lang], path) ?? lookup(TRANSLATIONS.en, path) ?? path;
  if (!params) return raw;
  return Object.entries(params).reduce(
    (acc, [key, value]) => acc.split(`{${key}}`).join(String(value)),
    raw,
  );
}

/* -------------------------------------------------------------------------- */
/*  React context                                                              */
/* -------------------------------------------------------------------------- */
interface LocaleContextValue {
  language: LanguageCode;
  currency: CurrencyCode;
  setLanguage: (l: LanguageCode) => void;
  setCurrency: (c: CurrencyCode) => void;
  t: (path: keyof Translations | string, params?: Record<string, string | number>) => string;
  formatPrice: (eurAmount: number) => string;
  languages: Language[];
  currencies: Currency[];
}

const LocaleContext = createContext<LocaleContextValue | undefined>(undefined);

const LANG_KEY = "ekb.language";
const CUR_KEY = "ekb.currency";
function readPreference(key:string){try{return localStorage.getItem(key);}catch{return null;}}
function savePreference(key:string,value:string){try{localStorage.setItem(key,value);}catch{/* Preferences must not prevent browsing when storage is disabled. */}}

export const LocaleProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    const saved = readPreference(LANG_KEY);
    return LANGUAGES.find(language=>language.code===saved)?.code??DEFAULT_LANGUAGE;
  });
  const [currency, setCurrencyState] = useState<CurrencyCode>(() => {
    const saved = readPreference(CUR_KEY);
    return CURRENCIES.find(currency=>currency.code===saved)?.code??DEFAULT_CURRENCY;
  });

  // Keep singleton in sync synchronously so non-React helpers (formatPrice/formatEUR)
  // see the new value during the SAME render that the key-based remount uses.
  activeLanguage = language;
  activeCurrency = currency;
  useEffect(() => { savePreference(LANG_KEY, language); }, [language]);
  useEffect(() => { savePreference(CUR_KEY, currency); }, [currency]);
  // Keep the document language in sync for screen readers and SEO.
  useEffect(() => { document.documentElement.lang = language; }, [language]);

  const setLanguage = (l: LanguageCode) => {
    activeLanguage = l;
    setLanguageState(l);
    // Auto-suggest currency on first language switch (only if user hasn't set one yet).
    if (!readPreference(CUR_KEY)) {
      activeCurrency = LANG_TO_CURRENCY[l];
      setCurrencyState(LANG_TO_CURRENCY[l]);
    }
  };

  const setCurrency = (c: CurrencyCode) => {
    activeCurrency = c;
    setCurrencyState(c);
  };

  const value = useMemo<LocaleContextValue>(() => ({
    language, currency,
    setLanguage,
    setCurrency,
    t: (path: string, params?: Record<string, string | number>) => translate(path, language, params),
    formatPrice,
    languages: LANGUAGES,
    currencies: CURRENCIES,
  }), [language, currency]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
};

export const useLocale = (): LocaleContextValue => {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error("useLocale must be used inside <LocaleProvider>");
  return ctx;
};
