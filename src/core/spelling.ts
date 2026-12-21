import type { BeeTier, CuratedWord } from '../types.js';
import { CURATED_WORDS } from '../data/curatedWords.js';

export interface DiffCell {
  kind: 'match' | 'substitute' | 'missing' | 'extra';
  expected?: string;
  typed?: string;
}

export interface SpellingCheckResult {
  correct: boolean;
  targetWord: string;
  attempt: string;
  normalizedTarget: string;
  normalizedAttempt: string;
  diff: DiffCell[];
  visualComparison: string;
  encouragement: string;
  memoryTrick: string;
}

/**
 * Normalizes a spelling attempt or target word by folding diacritics/accents,
 * lowercasing, and removing spaces, hyphens, and apostrophes.
 */
export function spellingKey(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Masks the target word (and common inflections like plurals, -ed, -ing) inside
 * example sentences or word histories so an AI Bee Judge never spoils the spelling.
 */
export function maskSpellingLeak(text: string, targetWord: string): string {
  if (!text || !targetWord) return text;
  const cleaned = targetWord.trim();
  if (cleaned.length < 2) return text;

  const stems = new Set<string>([cleaned]);
  if (cleaned.endsWith('e') && cleaned.length > 3) {
    stems.add(cleaned.slice(0, -1));
  }
  if (cleaned.endsWith('y') && cleaned.length > 3) {
    stems.add(`${cleaned.slice(0, -1)}i`);
  }

  let out = text;
  for (const stem of stems) {
    const pattern = new RegExp(`\\b${escapeRegex(stem)}[a-z]*\\b`, 'gi');
    out = out.replace(pattern, '______');
  }
  return out;
}

/**
 * Computes a gentle letter-by-letter alignment diff (Levenshtein backtrace)
 * between the child's attempt and the target word.
 */
export function computeSpellingDiff(attemptRaw: string, targetRaw: string): DiffCell[] {
  const a = spellingKey(attemptRaw);
  const t = spellingKey(targetRaw);
  const m = a.length;
  const n = t.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === t[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }

  const cells: DiffCell[] = [];
  let i = m;
  let j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === t[j - 1] && dp[i][j] === dp[i - 1][j - 1]) {
      cells.push({ kind: 'match', expected: t[j - 1], typed: a[i - 1] });
      i--;
      j--;
    } else if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
      cells.push({ kind: 'substitute', expected: t[j - 1], typed: a[i - 1] });
      i--;
      j--;
    } else if (j > 0 && dp[i][j] === dp[i][j - 1] + 1) {
      cells.push({ kind: 'missing', expected: t[j - 1] });
      j--;
    } else {
      cells.push({ kind: 'extra', typed: a[i - 1] });
      i--;
    }
  }
  return cells.reverse();
}

/** Builds a kid-friendly phonetic & pattern memory trick for any word. */
export function buildMemoryTrick(wordRaw: string, entry?: CuratedWord): string {
  const word = wordRaw.trim().toLowerCase();
  const hints: string[] = [];

  if (entry?.syllables) {
    hints.push(`Clap the beats: ${entry.syllables.toUpperCase()}.`);
  }
  const doubleMatch = word.match(/([a-z])\1/);
  if (doubleMatch) {
    hints.push(`Watch for the twin "${doubleMatch[1].toUpperCase()}${doubleMatch[1].toUpperCase()}" letters sitting side by side.`);
  }
  if (/ph/.test(word)) {
    hints.push(`Notice "PH" teaming up to make the /f/ sound (a classic Greek spelling clue!).`);
  } else if (/gh/.test(word)) {
    hints.push(`Spot the quiet "GH" hiding inside the word.`);
  } else if (/kn|wr|mb$|^gn|gn$/.test(word)) {
    // GN is silent only at the start (gnome) or end (sign); in magnet/magnolia the g is spoken.
    hints.push(`Listen for the sneaky silent consonant tucked into the spelling.`);
  } else if (/ie|ei/.test(word)) {
    const pair = word.includes('ei') ? 'E-I' : 'I-E';
    hints.push(`Picture the vowel order "${pair}" glowing bright honey-gold.`);
  } else if (/tion|sion/.test(word)) {
    hints.push(`Break off the familiar ending chunk ("${word.includes('sion') ? '-SION' : '-TION'}").`);
  }

  if (entry?.origin) {
    hints.push(`Language clue: ${entry.origin} roots often keep their classic spelling patterns.`);
  }

  if (hints.length === 0) {
    const chunked = word.length > 6 ? `${word.slice(0, Math.ceil(word.length / 2))}-${word.slice(Math.ceil(word.length / 2))}` : word;
    hints.push(`Picture it in two cozy chunks: ${chunked.toUpperCase()}, and trace each letter aloud.`);
  }
  return hints.slice(0, 2).join(' ');
}

export function findCuratedWord(query: string): CuratedWord | undefined {
  const key = spellingKey(query);
  if (!key) return undefined;
  return CURATED_WORDS.find((w) => spellingKey(w.word) === key);
}

/** Deterministically picks MeadowBee's Word of the Day for a YYYY-MM-DD date key. */
export function pickWordOfTheDay(dateKey?: string): { dateKey: string; word: CuratedWord } {
  const key = dateKey && /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey : new Date().toISOString().slice(0, 10);
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const index = Math.abs(hash) % CURATED_WORDS.length;
  return { dateKey: key, word: CURATED_WORDS[index] };
}

export function getWordsByTier(tier: BeeTier | 'all'): CuratedWord[] {
  if (tier === 'all') return [...CURATED_WORDS];
  return CURATED_WORDS.filter((w) => w.tier === tier);
}

/** Selects a deterministic or shuffled quiz set of curated words. */
export function selectQuizWords(options: {
  tier?: BeeTier | 'all';
  count?: number;
  topic?: string;
  seed?: string;
  /** Words to leave out (e.g. already on a study sheet or already quizzed). Matched case/accent-insensitively. */
  excludeWords?: string[];
}): CuratedWord[] {
  const tier = options.tier ?? 'one_bee';
  const count = Math.max(1, Math.min(20, options.count ?? 5));
  let pool = getWordsByTier(tier);

  if (options.excludeWords && options.excludeWords.length > 0) {
    const excluded = new Set(options.excludeWords.map(spellingKey).filter(Boolean));
    pool = pool.filter((w) => !excluded.has(spellingKey(w.word)));
  }

  if (options.topic && options.topic.trim()) {
    const q = options.topic.trim().toLowerCase();
    const matched = pool.filter(
      (w) =>
        w.definition.toLowerCase().includes(q) ||
        w.origin.toLowerCase().includes(q) ||
        w.wordHistory.toLowerCase().includes(q) ||
        w.partOfSpeech.toLowerCase().includes(q)
    );
    if (matched.length > 0) pool = matched;
  }

  // Deterministic pseudo-random shuffle when seed is provided, otherwise gentle random.
  const copy = [...pool];
  let state = 1337;
  if (options.seed) {
    for (let i = 0; i < options.seed.length; i++) {
      state = (Math.imul(state, 31) + options.seed.charCodeAt(i)) >>> 0;
    }
  } else {
    state = Math.floor(Math.random() * 0xffffffff) >>> 0;
  }
  const nextRand = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 0x100000000;
  };

  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

export function checkSpellingAttempt(
  targetWord: string,
  attempt: string,
  alternateSpellings: string[] = []
): SpellingCheckResult {
  const normalizedTarget = spellingKey(targetWord);
  const normalizedAttempt = spellingKey(attempt);
  const accepted = new Set([normalizedTarget, ...alternateSpellings.map(spellingKey)].filter(Boolean));
  const correct = normalizedAttempt.length > 0 && accepted.has(normalizedAttempt);
  const diff = computeSpellingDiff(attempt, targetWord);
  const entry = findCuratedWord(targetWord);

  const visualComparison = diff
    .map((c) => {
      if (c.kind === 'match') return (c.expected ?? '').toUpperCase();
      if (c.kind === 'substitute') return `[${(c.typed ?? '').toUpperCase()}→${(c.expected ?? '').toUpperCase()}]`;
      if (c.kind === 'missing') return `[+${(c.expected ?? '').toUpperCase()}]`;
      return `[-${(c.typed ?? '').toUpperCase()}]`;
    })
    .join(' ');

  const encouragement = correct
    ? `Buzz-worthy spelling! You nailed "${targetWord}" cleanly.`
    : `So close! Let's tuck "${targetWord}" into your Red → Green revision basket and try one more time.`;

  return {
    correct,
    targetWord,
    attempt,
    normalizedTarget,
    normalizedAttempt,
    diff,
    visualComparison,
    encouragement,
    memoryTrick: buildMemoryTrick(targetWord, entry),
  };
}

export function getMeadowRankName(lifetimePoints: number): string {
  if (lifetimePoints >= 5000) return 'Golden Meadow Monarch';
  if (lifetimePoints >= 2500) return 'Starlit Honey Scholar';
  if (lifetimePoints >= 1200) return 'Sunbeam Blossom Bee';
  if (lifetimePoints >= 500) return 'Clover Trail Explorer';
  if (lifetimePoints >= 150) return 'Honeycomb Apprentice';
  return 'Clover Sprout';
}

export function buildStudySheetMarkdown(options: {
  title: string;
  words: string[];
  mode: 'study' | 'quiz';
  spellerName?: string;
}): string {
  const cleanedWords = Array.from(
    new Set(
      options.words
        .map((w) => w.trim())
        .filter((w) => w.length > 0 && w.length <= 48)
    )
  ).slice(0, 100);

  // Words outside the curated bank only get a generated Memory Trick (no syllables, pronunciation,
  // definition, or sentence). Say so on the sheet so nobody mistakes a thin row for a complete one.
  const uncurated = cleanedWords.filter((w) => !findCuratedWord(w));
  const uncuratedNote =
    uncurated.length > 0
      ? `> **Note:** ${uncurated.length === 1 ? 'This word is' : `These ${uncurated.length} words are`} not in MeadowBee’s word bank yet, so ${uncurated.length === 1 ? 'it has' : 'they have'} a Memory Trick only (no syllables, pronunciation, or definition): ${uncurated.map((w) => `**${w}**`).join(', ')}. Add the meaning from your class list.`
      : '';

  // null = omit the line; '' = keep a real blank line. A blank line before `---` matters:
  // without it Markdown reads `---` as a setext underline and turns the Mode line into a heading.
  const headerLines = [
    `# 🐝 ${options.title}`,
    options.spellerName ? `**Speller:** ${options.spellerName}  ` : null,
    `**Mode:** ${options.mode === 'quiz' ? 'Parent Bee Judge Quiz Sheet (answers masked in sentences)' : 'Kid Study & Memory Sheet'} · **${cleanedWords.length} words**`,
    '',
    uncuratedNote || null,
    uncuratedNote ? '' : null,
    '---',
    '',
  ].filter((line): line is string => line !== null);

  const rows = cleanedWords.map((word, idx) => {
    const entry = findCuratedWord(word);
    const num = idx + 1;
    if (options.mode === 'quiz') {
      const pron = entry ? ` *(${entry.pronunciation})*` : '';
      const def = entry ? entry.definition : 'Read aloud and give a classroom definition.';
      const sent = entry ? maskSpellingLeak(entry.sentence, entry.word) : `Use ______ in a friendly sentence.`;
      const origin = entry ? ` · Origin: ${entry.origin}` : '';
      return `${num}. **${word}**${pron}${origin}\n   - **Definition:** ${def}\n   - **Masked Sentence:** "${sent}"`;
    }
    const syll = entry ? ` · \`${entry.syllables}\` *(${entry.pronunciation})*` : '';
    const trick = buildMemoryTrick(word, entry);
    const def = entry ? ` — ${entry.definition}` : '';
    return `${num}. **${word}**${syll}${def}\n   - **Memory Trick:** ${trick}`;
  });

  return [...headerLines, ...rows, '', '---', '*Generated with MeadowBee (Beuk Studio) · https://meadowbee.amplify.app/*'].join('\n');
}

/** Matches MeadowBee web app's Firestore rules & blueprint limit for custom word lists. */
export const MAX_CUSTOM_WORD_LIST_WORDS = 1000;

export interface NormalizedWordListResult {
  words: string[];
  removedCount: number;
  duplicateCount: number;
  truncatedCount: number;
}

/**
 * Normalizes and validates raw spelling words before syncing to Firestore:
 * - Strips leading list markers (e.g. "1.", "2)", "-", "•", "*") and outer punctuation
 * - Preserves Unicode letters, internal hyphens, apostrophes, and single spaces
 * - Rejects empty strings, punctuation/digit-only items, and entries longer than 48 chars
 * - Deduplicates case-insensitively while preserving the first occurrence's casing
 * - Caps at maxWords (default 1,000, matching MeadowBee's Firestore rules)
 */
export function normalizeCustomWordList(
  rawWords: string[],
  maxWords = MAX_CUSTOM_WORD_LIST_WORDS
): NormalizedWordListResult {
  const words: string[] = [];
  const seen = new Set<string>();
  let removedCount = 0;
  let duplicateCount = 0;
  let truncatedCount = 0;

  for (const raw of rawWords) {
    const stripped = raw
      .trim()
      .replace(/^(?:\d+[.)]\s+|[-•*–—]\s+)/, '')
      .replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (stripped.length < 1 || stripped.length > 48 || !/\p{L}/u.test(stripped)) {
      removedCount += 1;
      continue;
    }

    const dedupeKey = stripped.toLowerCase();
    if (seen.has(dedupeKey)) {
      duplicateCount += 1;
      continue;
    }
    seen.add(dedupeKey);

    if (words.length >= maxWords) {
      truncatedCount += 1;
      continue;
    }
    words.push(stripped);
  }

  return { words, removedCount, duplicateCount, truncatedCount };
}

