import type { WordEntry } from '../types';
import { maskWordInSentence } from './speechEngine';
import { spellingKey } from './spelling';

const KNOWN_LANGUAGES = [
  'Proto-Indo-European',
  'Indo-European',
  'Old High German',
  'Middle High German',
  'Middle Low German',
  'Low German',
  'Old English',
  'Middle English',
  'American English',
  'British English',
  'Old French',
  'Middle French',
  'Anglo-French',
  'Norman French',
  'Old Norse',
  'Old Dutch',
  'Middle Dutch',
  'Late Latin',
  'Medieval Latin',
  'New Latin',
  'Vulgar Latin',
  'Ancient Greek',
  'Late Greek',
  'English',
  'French',
  'Latin',
  'Greek',
  'German',
  'Dutch',
  'Norse',
  'Italian',
  'Spanish',
  'Portuguese',
  'Arabic',
  'Hebrew',
  'Sanskrit',
  'Persian',
  'Hindi',
  'Urdu',
  'Japanese',
  'Chinese',
  'Mandarin',
  'Cantonese',
  'Korean',
  'Russian',
  'Polish',
  'Czech',
  'Yiddish',
  'Turkish',
  'Swahili',
  'Malay',
  'Hawaiian',
  'Maori',
  'Algonquian',
  'Nahuatl',
  'Quechua',
  'Taino',
  'Scottish',
  'Scots',
  'Irish',
  'Welsh',
  'Gaelic',
  'Celtic',
  'Germanic',
  'Scandinavian',
  'Danish',
  'Swedish',
  'Norwegian',
  'Icelandic',
  'Finnish',
  'Hungarian',
];

const LANGUAGE_REGEX = new RegExp(
  `\\b(${KNOWN_LANGUAGES.map((l) => l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`,
  'g'
);

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Normalizes archaic ligatures and macrons so text never looks garbled on screen or in speech. */
export function cleanArchaicChars(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/Æ/g, 'Ae')
    .replace(/æ/g, 'ae')
    .replace(/Œ/g, 'Oe')
    .replace(/œ/g, 'oe')
    .replace(/Þ/g, 'Th')
    .replace(/þ/g, 'th')
    .replace(/Ð/g, 'Dh')
    .replace(/ð/g, 'dh')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildInflectionPattern(word: string): RegExp {
  const w = word.trim();
  const variants = new Set<string>();
  const esc = (s: string) => escapeRegex(s);

  variants.add(`${esc(w)}(?:['’]s|s|es|ed|ing|d|er|est|ly)?`);

  // Silent-e drop: bamboozle -> bamboozling / bamboozled / bamboozler
  if (/e$/i.test(w) && w.length >= 4) {
    variants.add(`${esc(w.slice(0, -1))}(?:ing|ed|er|est|y|ily)`);
  }
  // Consonant + y -> ies / ied / ier / iest / ily: butterfly -> butterflies, hurry -> hurried
  if (/[^aeiou]y$/i.test(w) && w.length >= 3) {
    variants.add(`${esc(w.slice(0, -1))}(?:ies|ied|ier|iest|ily)`);
  }
  // Doubled final consonant: hop -> hopped / hopping
  if (/[bcdfghjklmnpqrstvwxz]$/i.test(w) && w.length >= 3) {
    const last = w.slice(-1);
    variants.add(`${esc(w + last)}(?:ed|ing|er|est|y)`);
  }

  return new RegExp(`(^|[^a-zA-Z])(?:${Array.from(variants).join('|')})(?=[^a-zA-Z]|$)`, 'gi');
}

/** Masks the target word, its variants, and inflections so quiz clues never leak spelling. */
export function maskSpellingLeak(
  text: string,
  word: string,
  alternateSpellings?: string[]
): string {
  if (!text) return '';
  let out = maskWordInSentence(text, word);
  const candidates = [word, ...(alternateSpellings ?? [])]
    .map((w) => w.trim())
    .filter(Boolean);

  for (const cand of candidates) {
    out = out.replace(buildInflectionPattern(cand), '$1______');
    const folded = cleanArchaicChars(cand);
    if (folded && folded.toLowerCase() !== cand.toLowerCase()) {
      out = out.replace(buildInflectionPattern(folded), '$1______');
    }
  }
  return out;
}

function joinNaturalList(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function extractLanguages(text: string, fallbackOrigin?: string): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  const add = (lang: string) => {
    const clean = lang.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      found.push(clean);
    }
  };

  let match: RegExpExecArray | null;
  LANGUAGE_REGEX.lastIndex = 0;
  while ((match = LANGUAGE_REGEX.exec(text)) !== null) {
    add(match[1]);
  }
  if (fallbackOrigin) {
    LANGUAGE_REGEX.lastIndex = 0;
    while ((match = LANGUAGE_REGEX.exec(fallbackOrigin)) !== null) {
      add(match[1]);
    }
  }
  return found;
}

function leaksTargetWord(snippet: string, word: string, alternates?: string[]): boolean {
  const key = spellingKey(word);
  const snippetKey = spellingKey(snippet);
  if (!key || !snippetKey) return false;
  if (snippetKey.includes(key)) return true;
  for (const alt of alternates ?? []) {
    const altKey = spellingKey(alt);
    if (altKey && snippetKey.includes(altKey)) return true;
  }
  // Check substantial tail/stem chunks (4+ chars) to avoid leaking e.g. "baft" for "abaft"
  if (key.length >= 5) {
    const words = snippet.toLowerCase().split(/[^a-z]+/).filter(Boolean);
    for (const token of words) {
      if (token.length >= 4 && key.includes(token)) {
        return true;
      }
    }
  }
  return false;
}

function extractQuotedGlosses(text: string, word: string, alternates?: string[]): string[] {
  const glosses: string[] = [];
  const seen = new Set<string>();
  const quoteRegex = /[“"]([^”"]+)[”"]/g;
  let match: RegExpExecArray | null;
  while ((match = quoteRegex.exec(text)) !== null) {
    const cleaned = cleanArchaicChars(match[1]).replace(/[,;:.!?]+$/g, '').trim();
    if (cleaned.length < 2) continue;
    if (leaksTargetWord(cleaned, word, alternates)) continue;
    const lower = cleaned.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      glosses.push(cleaned);
    }
  }
  return glosses;
}

function looksLikeDictionaryEtymology(text: string, contentSource?: WordEntry['contentSource']): boolean {
  if (!text) return false;
  if (contentSource === 'curated') return false;
  if (/\s\+\s/.test(text)) return true;
  if (/[æœþð]/i.test(text)) return true;
  if (/\b(?:from|alteration of|blend of|short for|back-formation|borrowed from|modification of|irregular from)\b/i.test(text)) {
    // Lexicographer chain (e.g. "Middle English, from a- + baft ...")
    if (/^[A-Z][a-zA-Z\s-]+,\s*from\b/.test(text)) return true;
    if (/\bfrom\s+(?:Old|Middle|Late|New|Medieval|Vulgar|Ancient)?\s*[A-Z][a-z]+\s+[a-z-]+\b/.test(text)) return true;
    if (/\bfrom\s+[a-z]+-\b/i.test(text)) return true;
  }
  return false;
}

/**
 * Formats a word's etymology/history into clean, kid-friendly prose without garbled
 * dictionary symbols (like "a- + baft" or "bæftan") and without leaking the spelling.
 */
export function formatWordHistory(
  entry: WordEntry,
  options: { quizMode?: boolean } = {}
): { hasHistory: boolean; heading: string; text: string; spokenText: string } {
  const rawHistory = entry.wordHistory.trim();
  const rawOrigin = entry.origin.trim();
  const quizMode = Boolean(options.quizMode);

  if (!rawHistory && !rawOrigin) {
    return {
      hasHistory: false,
      heading: 'History of the Word',
      text: '',
      spokenText: '',
    };
  }

  const languages = extractLanguages(rawHistory, rawOrigin);
  const primaryOrigin = rawOrigin || languages[0] || '';
  const heading = primaryOrigin ? `History of the Word · ${primaryOrigin}` : 'History of the Word';

  // Raw lexicographer etymologies (e.g., Merriam-Webster "Middle English, from a- + baft ...")
  // leak morphemes and show garbled Old English notation. Convert them to clean language + root meanings.
  if (looksLikeDictionaryEtymology(rawHistory, entry.contentSource)) {
    const glosses = extractQuotedGlosses(rawHistory, entry.word, entry.alternateSpellings);
    let summary = '';
    if (languages.length > 0 && glosses.length > 0) {
      const quoted = glosses.map((g) => `“${g}”`);
      summary = `Comes from ${joinNaturalList(languages)}, from older roots meaning ${joinNaturalList(quoted)}.`;
    } else if (languages.length > 0) {
      summary = `Language of origin: ${joinNaturalList(languages)}.`;
    } else if (glosses.length > 0) {
      const quoted = glosses.map((g) => `“${g}”`);
      summary = `Built from older roots meaning ${joinNaturalList(quoted)}.`;
    } else {
      const cleaned = cleanArchaicChars(rawHistory).replace(/\s*\+\s*/g, ' and ');
      summary = quizMode
        ? maskSpellingLeak(cleaned, entry.word, entry.alternateSpellings)
        : cleaned;
    }

    return {
      hasHistory: true,
      heading,
      text: summary,
      spokenText: summary,
    };
  }

  // Hand-written kid-friendly word history (curated bank)
  let cleanText = cleanArchaicChars(rawHistory);
  if (!cleanText && rawOrigin) {
    cleanText = `Language of origin: ${rawOrigin}.`;
  }

  if (quizMode && cleanText) {
    // Strip leading foreign-word citation like "Old English maedwe, describing..." -> "From Old English, describing..."
    cleanText = cleanText.replace(
      /^((?:Old|Middle|Late|New|Medieval|Ancient)?\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s+([a-z'-]+),\s*/i,
      (full, lang: string, cited: string) => {
        const isLang = extractLanguages(lang).length > 0;
        if (!isLang) return full;
        if (leaksTargetWord(cited, entry.word, entry.alternateSpellings) || cited.length >= 3) {
          return `From ${lang.trim()}, `;
        }
        return full;
      }
    );
    cleanText = maskSpellingLeak(cleanText, entry.word, entry.alternateSpellings);
    // Also mask any remaining standalone word token >= 4 chars that is a large substring of the target word
    const targetKey = spellingKey(entry.word);
    if (targetKey.length >= 5) {
      cleanText = cleanText.replace(/\b[a-zA-Z]{4,}\b/g, (tok) => {
        const lower = tok.toLowerCase();
        if (
          lower !== 'from' &&
          lower !== 'english' &&
          lower !== 'meaning' &&
          lower !== 'word' &&
          targetKey.includes(lower)
        ) {
          return '______';
        }
        return tok;
      });
    }
  }

  const spokenText = primaryOrigin && !cleanText.toLowerCase().includes(primaryOrigin.toLowerCase())
    ? `From ${primaryOrigin}. ${cleanText}`
    : cleanText;

  return {
    hasHistory: Boolean(cleanText),
    heading,
    text: cleanText,
    spokenText,
  };
}

function cleanDefinitionClause(definition: string, word: string, alternates?: string[]): string {
  const trimmed = definition.trim().replace(/[.!?]+$/, '');
  if (!trimmed) return '';
  // Avoid leaking the spelling inside the definition clause itself
  const safe = maskSpellingLeak(trimmed, word, alternates);
  if (safe.includes('______')) return '';
  return safe.charAt(0).toLowerCase() + safe.slice(1);
}

/**
 * Returns a natural, speakable example sentence for every word — using the curated or
 * dictionary sentence when available, and building a clean contextual pronouncer sentence
 * from the word's part of speech and meaning when the dictionary didn't supply one.
 */
export function getExampleSentence(entry: WordEntry): {
  raw: string;
  masked: string;
  isFallback: boolean;
} {
  const existing = entry.sentence.trim();
  if (existing) {
    return {
      raw: existing,
      masked: maskSpellingLeak(existing, entry.word, entry.alternateSpellings),
      isFallback: false,
    };
  }

  const w = entry.word.trim();
  const pos = entry.partOfSpeech.trim().toLowerCase();
  const def = cleanDefinitionClause(entry.definition, w, entry.alternateSpellings);

  let raw: string;
  if (def) {
    if (pos.includes('adverb')) {
      raw = `In the story, the action moved ${w}, which means ${def}.`;
    } else if (pos.includes('adjective')) {
      raw = `The narrator described it as ${w}, meaning ${def}.`;
    } else if (pos.includes('verb')) {
      const looksInflected = /(?:ed|ing|s)$/i.test(w);
      if (looksInflected) {
        raw = `In the chapter, the word ${w} is used to mean ${def}.`;
      } else {
        raw = `In the story, they decided to ${w}, which means ${def}.`;
      }
    } else if (pos.includes('noun')) {
      raw = `In our reading, we learned about the ${w}, which means ${def}.`;
    } else {
      raw = `In class today, we used the word ${w}, meaning ${def}.`;
    }
  } else {
    raw = `Listen closely for the word in this sentence: Please spell ${w} carefully.`;
  }

  return {
    raw,
    masked: maskSpellingLeak(raw, w, entry.alternateSpellings),
    isFallback: true,
  };
}
