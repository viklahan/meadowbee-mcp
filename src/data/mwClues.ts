/**
 * Merriam-Webster clue extraction — pure functions shared by scripts/enrich-from-mw.ts
 * (which fetches and caches) and the app (which merges the result into word entries).
 *
 * Rules (never fabricate):
 *  - Only fields MW actually returns are filled; anything else stays ''.
 *  - A word with no usable MW entry is 'blocked' (needs-source), never filled.
 *  - Entries MW flags as offensive are skipped (kid app).
 *  - A "stem" match is used ONLY when the word is an inflection of the headword (plural,
 *    -ed, -ing: "abolitionists" → "abolitionist", "alveoli" → "alveolus"). It keeps
 *    definition and etymology, but NOT part of speech/pronunciation/syllables/sentence:
 *    those belong to the headword, and an unmasked example would leak the spelling.
 *  - A derived word that MW only lists under another entry ("adulation" under "adulate")
 *    is blocked: the headword's definition describes a different word (V, 2026-12-17).
 *  - A sentence is used only if it contains the exact target word, so quiz mode can mask it.
 */

export type MwRef = 'sd4' | 'sd2';

export const MW_REF_LABEL: Record<MwRef, string> = {
  sd4: "Merriam-Webster's School Dictionary",
  sd2: "Merriam-Webster's Elementary Dictionary",
};

export interface MwFilled {
  status: 'filled';
  ref: MwRef;
  fetchedAt: string;
  mwId: string;
  matchType: 'headword' | 'stem';
  /** MW headword the clues belong to (differs from the word for stem matches). */
  matchedHeadword: string;
  partOfSpeech: string;
  pronunciation: string;
  syllables: string;
  definition: string;
  /** MW etymology as plain text; shown as the word history. */
  etymology: string;
  sentence: string;
}

export interface MwBlocked {
  status: 'blocked';
  /** Dictionaries that were asked and had no usable entry. */
  refs: MwRef[];
  fetchedAt: string;
  reason: 'no-match' | 'offensive-only' | 'derived-form-only';
  /** For 'derived-form-only': the MW entry the word is listed under (e.g. "adulate"). */
  relatedHeadword?: string;
  /** MW's spelling suggestions, kept for the parent to review; never used as clues. */
  suggestions: string[];
}

export type MwResult = MwFilled | MwBlocked;

export interface MwCluesFile {
  source: string;
  generatedAt: string;
  /** keyed by official word id (woc_<letters>) */
  words: Record<string, MwResult>;
}

interface MwEntry {
  meta?: { id?: string; stems?: string[]; offensive?: boolean };
  hwi?: { hw?: string; prs?: { mw?: string }[] };
  ins?: { if?: string }[];
  uros?: { ure?: string }[];
  fl?: string;
  def?: { sseq?: unknown[] }[];
  et?: unknown[];
  shortdef?: string[];
}

/** Turns MW running-text markup into plain text. */
export function stripMwMarkup(text: string): string {
  return text
    .replace(/\{sup\}.*?\{\/sup\}/g, '')
    .replace(/\{bc\}/g, ': ')
    .replace(/\{ldquo\}/g, '“')
    .replace(/\{rdquo\}/g, '”')
    .replace(/\{(?:a_link|d_link|i_link|et_link|mat|sx|dxt)\|([^|}]*)[^}]*\}/g, '$1')
    .replace(/\{dx\}.*?\{\/dx\}/g, '')
    .replace(/\{\/?[a-z_]+\}/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s:]+/, '')
    .trim();
}

const norm = (s: string) => s.replace(/\*/g, '').trim().toLowerCase();

function firstVis(entry: MwEntry): string {
  // def[].sseq is nested arrays; walk it and return the first "vis" example text.
  const stack: unknown[] = [...(entry.def ?? []).map((d) => d.sseq ?? [])];
  while (stack.length) {
    const node = stack.shift();
    if (!Array.isArray(node)) {
      if (node && typeof node === 'object') stack.unshift(...Object.values(node as object));
      continue;
    }
    if (node[0] === 'vis' && Array.isArray(node[1])) {
      const t = (node[1] as { t?: string }[])[0]?.t;
      if (t) return stripMwMarkup(t);
    }
    stack.unshift(...node);
  }
  return '';
}

function etymology(entry: MwEntry): string {
  const parts = (entry.et ?? [])
    .filter((p): p is [string, string] => Array.isArray(p) && p[0] === 'text' && typeof p[1] === 'string')
    .map((p) => stripMwMarkup(p[1]));
  return parts.join(' ').trim();
}

function containsWord(sentence: string, word: string): boolean {
  const esc = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}])${esc}([^\\p{L}]|$)`, 'iu').test(sentence);
}

/**
 * True when `word` is an inflected form of the entry's headword: listed by MW in `ins`
 * (irregular plurals etc.), or a regular -s/-es/-ies/-ed/-ied/-ing form. A word MW lists
 * as a run-on (`uros`, its own part of speech) is a derived word, never an inflection.
 */
export function isInflectionOf(word: string, entry: MwEntry): boolean {
  const w = word.trim().toLowerCase();
  const h = norm(entry.hwi?.hw ?? '');
  if (!h || w === h) return false;
  if ((entry.uros ?? []).some((u) => norm(u.ure ?? '') === w)) return false;
  if ((entry.ins ?? []).some((i) => norm(i.if ?? '') === w)) return true;
  const stem = h.endsWith('e') ? h.slice(0, -1) : h;
  const last = h[h.length - 1];
  const forms = [
    h + 's', h + 'es', h + 'ed', h + 'd', h + 'ing', stem + 'ing', stem + 'ed',
    h + last + 'ed', h + last + 'ing',
    ...(h.endsWith('y') ? [h.slice(0, -1) + 'ies', h.slice(0, -1) + 'ied'] : []),
  ];
  return forms.includes(w);
}

/**
 * Picks clues for `word` from one MW API response body (already JSON-parsed).
 * Returns null when this dictionary has no usable entry (caller may try another ref).
 */
export function extractFromMw(
  word: string,
  body: unknown,
  ref: MwRef,
  fetchedAt: string
): MwFilled | { none: true; offensiveOnly: boolean; suggestions: string[]; relatedHeadword?: string } {
  const arr = Array.isArray(body) ? body : [];
  const suggestions = arr.filter((x): x is string => typeof x === 'string');
  const all = arr.filter((x): x is MwEntry => !!x && typeof x === 'object');
  const safe = all.filter((e) => !e.meta?.offensive);
  const target = word.trim().toLowerCase();

  const headword = safe.filter((e) => norm(e.hwi?.hw ?? '') === target);
  const listed = safe.filter((e) => (e.meta?.stems ?? []).some((s) => s.toLowerCase() === target));
  const stem = listed.filter((e) => isInflectionOf(target, e));
  const matchType: 'headword' | 'stem' | null = headword.length ? 'headword' : stem.length ? 'stem' : null;
  const primary = matchType === 'headword' ? headword[0] : matchType === 'stem' ? stem[0] : undefined;

  const definition = primary?.shortdef?.[0] ? stripMwMarkup(primary.shortdef[0]) : '';
  if (!primary || !definition) {
    const offensiveOnly = all.length > 0 && safe.length === 0;
    const derived = !headword.length && listed[0] ? norm(listed[0].hwi?.hw ?? '') : '';
    return { none: true, offensiveOnly, suggestions, ...(derived ? { relatedHeadword: derived } : {}) };
  }

  const isHead = matchType === 'headword';
  const prs = primary.hwi?.prs?.[0]?.mw?.trim() ?? '';
  // MW abbreviates repeated pronunciations ("-ˈlish-nəst"); a fragment is not a pronunciation.
  const pronunciation = isHead && prs && !prs.startsWith('-') && !prs.endsWith('-') ? prs : '';
  const vis = isHead ? firstVis(primary) : '';

  return {
    status: 'filled',
    ref,
    fetchedAt,
    mwId: primary.meta?.id ?? '',
    matchType: matchType!,
    matchedHeadword: norm(primary.hwi?.hw ?? ''),
    partOfSpeech: isHead ? primary.fl ?? '' : '', // a related form's part of speech can differ (abash → abashed)
    pronunciation,
    syllables: isHead && (primary.hwi?.hw ?? '').includes('*') ? (primary.hwi!.hw as string).replace(/\*/g, '·') : '',
    definition,
    etymology: etymology(primary),
    sentence: vis && containsWord(vis, word) ? vis : '',
  };
}
