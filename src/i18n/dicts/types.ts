import type { LanguageCode } from "../config";

/** Arbitrarily nested dictionary of strings. */
export interface DictNode { [key: string]: string | DictNode }
/** One dictionary slice, provided for every supported language. */
export type LangMap = Record<LanguageCode, DictNode>;
