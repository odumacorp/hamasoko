import sw from "./sw.json";
import { APP_NAME } from "../config";

export type Locale = "en" | "sw";
export type Vars = Record<string, string | number>;

const dictionaries: Record<string, Record<string, string>> = { sw };

export const dictionary = (locale: string): Record<string, string> => dictionaries[locale] ?? {};

/** English text is the key, so a missing translation still reads correctly. {app} is always the product name. */
export function format(text: string, vars?: Vars) {
  const all: Vars = { app: APP_NAME, ...vars };
  return text.replace(/\{(\w+)\}/g, (m, k) => (k in all ? String(all[k]) : m));
}

export function translate(locale: string, key: string, vars?: Vars) {
  return format(dictionary(locale)[key] ?? key, vars);
}
