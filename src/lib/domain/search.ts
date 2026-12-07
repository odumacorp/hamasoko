export type SynonymRow = { term: string; means: string };

const STOP = new Set([
  "a", "an", "and", "the", "for", "of", "with", "in", "to", "or", "my", "i", "need", "looking", "want",
  "set", "good", "used", "new", "old", "small", "big", "large", "seater", "piece", "na", "ya", "wa", "kwa",
]);

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const singular = (w: string) =>
  w.length > 4 && w.endsWith("ies") ? `${w.slice(0, -3)}y` : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w;

export function tokens(text: string): string[] {
  return normalize(text).split(" ").filter(Boolean).map(singular);
}

/** Words worth matching on, without filler such as "a" or "used". */
export function keywords(text: string): string[] {
  const all = tokens(text);
  const kept = all.filter((w) => !STOP.has(w) && !/^\d+$/.test(w));
  return kept.length ? kept : all;
}

/** Every word that means the same as `word`, following the synonym list both ways. */
export function expand(word: string, synonyms: SynonymRow[]): string[] {
  const w = singular(normalize(word));
  const out = new Set([w]);
  const rows = synonyms.map((s) => ({ term: singular(normalize(s.term)), means: singular(normalize(s.means)) }));
  const meanings = new Set([w]);
  for (const r of rows) if (r.term === w) meanings.add(r.means);
  for (const r of rows) {
    if (meanings.has(r.means) || meanings.has(r.term)) {
      out.add(r.means);
      out.add(r.term);
    }
  }
  return [...out];
}

/** Each query word, as a list of acceptable alternatives. */
export function queryGroups(query: string, synonyms: SynonymRow[]): string[][] {
  return keywords(query).map((w) => expand(w, synonyms));
}

const hasWord = (haystack: string[], needle: string) =>
  needle.includes(" ")
    ? ` ${haystack.join(" ")} `.includes(` ${needle} `)
    : haystack.some((h) => h === needle || (needle.length >= 3 && h.startsWith(needle)));

/** True when every query word (or one of its synonyms) appears in the text. */
export function matchesQuery(text: string, query: string, synonyms: SynonymRow[]): boolean {
  const words = tokens(text);
  return queryGroups(query, synonyms).every((group) => group.some((alt) => hasWord(words, alt)));
}

/** True when the two texts share at least one meaningful word or synonym. */
export function sharesKeyword(wanted: string, offered: string, synonyms: SynonymRow[]): boolean {
  const words = tokens(offered);
  return queryGroups(wanted, synonyms).some((group) => group.some((alt) => hasWord(words, alt)));
}
