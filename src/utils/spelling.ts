import type { WordEntry } from '../types';

/**
 * The letters a speller actually says out loud, used for grading and for tile/slot counts.
 *
 * Official list entries include accents ("château"), spaces ("taedium vitae"), hyphens
 * ("sci-fi") and apostrophes ("tam-o'-shanter"). The letter pad, the speech parser and
 * the scramble tiles only produce a–z, so both sides are reduced to the same key:
 * accents folded to the base letter, case dropped, everything that isn't a–z removed.
 *
 * Trade-off (V's call to tighten): this accepts "chateau" for "château" and "scifi" for
 * "sci-fi". A stricter key would teach hyphen/space placement but needs input for them.
 */
export function spellingKey(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
}

/** Every spelling the source list accepts for this entry: the headword plus printed alternates. */
export function acceptedSpellingKeys(entry: Pick<WordEntry, 'word' | 'alternateSpellings'>): Set<string> {
  const keys = new Set<string>([spellingKey(entry.word)]);
  for (const alt of entry.alternateSpellings ?? []) keys.add(spellingKey(alt));
  keys.delete('');
  return keys;
}

export function isAcceptedSpelling(
  attempt: string,
  entry: Pick<WordEntry, 'word' | 'alternateSpellings'>
): boolean {
  const key = spellingKey(attempt);
  return key.length > 0 && acceptedSpellingKeys(entry).has(key);
}
