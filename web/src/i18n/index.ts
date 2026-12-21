import { en } from "./en";
import { es } from "./es";
import { pt, type Dict } from "./pt";

export type Locale = "pt-BR" | "en" | "es";
export type { Dict };
export const dictionaries: Record<Locale, Dict> = { "pt-BR": pt, en, es };

/** Troca {n} (e outras chaves) no texto do dicionário. */
export function fmt(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""));
}
