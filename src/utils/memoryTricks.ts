import type {
  BeeTier,
  ChildProfile,
  CustomWordItem,
  CustomWordList,
  HoneycombReviewItem,
  HoneycombReviewUrgency,
  OfflineMemoryTrick,
  WordEntry,
  WordProgress,
} from '../types';
import { getWordBankState, getWordById, WORD_BANK } from '../data/wordBank';
import { enrichWordEntry, splitSyllables } from '../data/wordEnricher';

// Lowercase lookup over the word bank, rebuilt whenever the bank changes (the official
// list arrives after sign-in, so an index built at import time would miss it).
const lowercaseIndex = new Map<string, WordEntry>();
let lowercaseIndexVersion = -1;
const wordByLowercase = {
  map(): Map<string, WordEntry> {
    const { version } = getWordBankState();
    if (version !== lowercaseIndexVersion) {
      lowercaseIndex.clear();
      for (const entry of WORD_BANK) lowercaseIndex.set(entry.word.toLowerCase(), entry);
      lowercaseIndexVersion = version;
    }
    return lowercaseIndex;
  },
  get(key: string) {
    return this.map().get(key);
  },
  has(key: string) {
    return this.map().has(key);
  },
};

interface CuratedMnemonic {
  patternLabel: string;
  highlightSubstrings: string[];
  safeRetryHint: string;
  mnemonicTip: string;
}

const CURATED_MNEMONICS: Record<string, CuratedMnemonic> = {
  because: {
    patternLabel: 'Acronym Trick',
    highlightSubstrings: ['au'],
    safeRetryHint: 'Think of the famous 7-word elephant acronym to nail every single letter!',
    mnemonicTip: 'Big Elephants Can Always Understand Small Elephants — B-E-C-A-U-S-E!',
  },
  separate: {
    patternLabel: 'Hidden Word',
    highlightSubstrings: ['arat'],
    safeRetryHint: 'Watch the middle vowel carefully — there is a tiny 3-letter animal hiding inside!',
    mnemonicTip: 'There is always a RAT hiding inside sep-A-RAT-e!',
  },
  necessary: {
    patternLabel: 'Double Letter Count',
    highlightSubstrings: ['c', 'ss'],
    safeRetryHint: 'Remember the shirt trick: 1 collar and 2 sleeves!',
    mnemonicTip: 'A shirt has 1 Collar (c) and 2 Sleeves (ss) — ne-C-e-SS-ary.',
  },
  friend: {
    patternLabel: 'Hidden Ending',
    highlightSubstrings: ['ie', 'end'],
    safeRetryHint: 'Notice the vowel order and the 3-letter word at the very end.',
    mnemonicTip: 'A good friEND stays with you right to the END — put I before E!',
  },
  island: {
    patternLabel: 'Silent Letter + Hidden Words',
    highlightSubstrings: ['is'],
    safeRetryHint: 'It has a silent letter near the start — think of two tiny words joined together.',
    mnemonicTip: 'An island IS LAND surrounded by water — remember the silent S in IS-land!',
  },
  rhythm: {
    patternLabel: 'No Regular Vowels',
    highlightSubstrings: ['rh', 'y'],
    safeRetryHint: 'Starts with a Greek consonant pair and uses Y as its only vowel!',
    mnemonicTip: 'Rhythm Helps Your Two Hips Move — R-H-Y-T-H-M!',
  },
  wednesday: {
    patternLabel: 'Silent D Beat',
    highlightSubstrings: ['dn'],
    safeRetryHint: 'Say all three syllables like a robot in your head, including the hidden D!',
    mnemonicTip: 'Say WED-NES-DAY in your head so you never forget the silent D!',
  },
  believe: {
    patternLabel: 'I Before E',
    highlightSubstrings: ['lie'],
    safeRetryHint: 'Listen for the hidden 3-letter word right in the middle.',
    mnemonicTip: 'Never beLIEve a LIE — put I before E right in the middle!',
  },
  receive: {
    patternLabel: 'E Before I After C',
    highlightSubstrings: ['cei'],
    safeRetryHint: 'Remember the classic rhyme: "I before E, except after C!"',
    mnemonicTip: 'I before E, except after C — re-CEI-ve!',
  },
  calendar: {
    patternLabel: 'Tricky Ending',
    highlightSubstrings: ['ar'],
    safeRetryHint: 'The last two letters sound like "-er" but use a different vowel.',
    mnemonicTip: 'Ends with -DAR, just like a bright gold stAR marked on your calendAR!',
  },
  definitely: {
    patternLabel: 'Hidden Word',
    highlightSubstrings: ['finite'],
    safeRetryHint: 'Watch the middle vowels — there is an "i" hiding where it sounds like "a"!',
    mnemonicTip: 'De-FINITE-ly has the word FINITE inside — no letter A anywhere!',
  },
  tomorrow: {
    patternLabel: 'Double Letter Count',
    highlightSubstrings: ['m', 'rr'],
    safeRetryHint: 'Count the M and R letters carefully — only one of them is doubled!',
    mnemonicTip: 'One M, two R’s — to-M-o-RR-ow!',
  },
  broccoli: {
    patternLabel: 'Double Letter Count',
    highlightSubstrings: ['cc', 'l'],
    safeRetryHint: 'Watch which consonant doubles and which one stays single.',
    mnemonicTip: 'Two C’s and one L — bro-CC-o-L-i!',
  },
  library: {
    patternLabel: 'Double R Sound',
    highlightSubstrings: ['br'],
    safeRetryHint: 'Say the first R clearly in your head before the ending!',
    mnemonicTip: 'Don’t skip the first R — li-BR-ary has two R’s!',
  },
  accommodate: {
    patternLabel: 'Twin Double Letters',
    highlightSubstrings: ['cc', 'mm'],
    safeRetryHint: 'This big word has TWO sets of double consonants!',
    mnemonicTip: 'A-CC-o-MM-odate is roomy enough for two C’s and two M’s!',
  },
  dessert: {
    patternLabel: 'Double S Trick',
    highlightSubstrings: ['ss'],
    safeRetryHint: 'Think about whether you want one scoop or TWO scoops!',
    mnemonicTip: 'Two S’s in de-SS-ert because you always want Seconds of sweet treats!',
  },
  desert: {
    patternLabel: 'Single S Trick',
    highlightSubstrings: ['s'],
    safeRetryHint: 'Think of dry Sand — just one S here!',
    mnemonicTip: 'De-S-ert has just one S for dry Sand (unlike sweet deSSert)!',
  },
  february: {
    patternLabel: 'Chilly BR Sound',
    highlightSubstrings: ['br'],
    safeRetryHint: 'Say it slowly — there is a chilly two-letter winter sound in the middle!',
    mnemonicTip: 'Fe-BR-uary is so cold you shiver "BR!" right in the middle!',
  },
  knowledge: {
    patternLabel: 'Silent K + DGE',
    highlightSubstrings: ['kn', 'dge'],
    safeRetryHint: 'Starts with a silent letter and ends with a 3-letter /j/ spelling.',
    mnemonicTip: 'You KNOW what you learn — keep the silent K in KNOW-ledge and -DGE at the end!',
  },
  weird: {
    patternLabel: 'Rule Breaker EI',
    highlightSubstrings: ['ei'],
    safeRetryHint: 'This word breaks the usual "I before E" rule!',
    mnemonicTip: 'WE are w-EI-rd — it starts with WE, putting E before I!',
  },
  piece: {
    patternLabel: 'Hidden Word',
    highlightSubstrings: ['pie'],
    safeRetryHint: 'Starts with a tasty 3-letter dessert word!',
    mnemonicTip: 'Have a PIE-ce of warm apple PIE — starts P-I-E!',
  },
  restaurant: {
    patternLabel: 'French Vowel Pair',
    highlightSubstrings: ['au'],
    safeRetryHint: 'Listen for the tricky two-letter vowel pair in the middle syllable.',
    mnemonicTip: 'Picture a golden AU menu in the middle of rest-AU-rant!',
  },
  surprise: {
    patternLabel: 'Hidden First R',
    highlightSubstrings: ['ur'],
    safeRetryHint: 'Don’t drop the quiet R near the beginning of the word!',
    mnemonicTip: 'Say SUR-prise clearly so you keep the first R!',
  },
  environment: {
    patternLabel: 'Hidden Word',
    highlightSubstrings: ['iron'],
    safeRetryHint: 'There is a strong 4-letter metal word hiding inside!',
    mnemonicTip: 'Keep our earth strong as IRON — env-IRON-ment!',
  },
  government: {
    patternLabel: 'Quiet N',
    highlightSubstrings: ['rn'],
    safeRetryHint: 'Think of the root verb before adding "-ment"!',
    mnemonicTip: 'It comes from goverN + ment — don’t drop the N!',
  },
  beautiful: {
    patternLabel: 'Three-Vowel Opening',
    highlightSubstrings: ['eau'],
    safeRetryHint: 'Starts with a special 3-vowel French trio after the B!',
    mnemonicTip: 'B-E-A-utiful: Big Elephants Are always beautiful!',
  },
  different: {
    patternLabel: 'Middle Vowel Beat',
    highlightSubstrings: ['ff', 'er'],
    safeRetryHint: 'Watch the double consonant AND the quiet middle syllable.',
    mnemonicTip: 'Say DIFF-ER-ENT in three clear beats so you keep the middle E!',
  },
  grammar: {
    patternLabel: 'AR Ending',
    highlightSubstrings: ['mm', 'ar'],
    safeRetryHint: 'Double M in the middle, and the ending rhymes with "star" in spelling!',
    mnemonicTip: 'Double M and an -AR ending — gra-MM-AR is a stAR!',
  },
  business: {
    patternLabel: 'Root Shift Y -> I',
    highlightSubstrings: ['usi'],
    safeRetryHint: 'Think of the word "busy" changing its Y to an I!',
    mnemonicTip: 'Start with BUSY, swap Y for I, and add -ness — BUSI-ness!',
  },
  grateful: {
    patternLabel: 'Root Family',
    highlightSubstrings: ['grat'],
    safeRetryHint: 'Related to "gratitude", not "great"!',
    mnemonicTip: 'GRATE-ful comes from GRAT-itude — no "ea" inside!',
  },
  embarrass: {
    patternLabel: 'Twin Double Letters',
    highlightSubstrings: ['rr', 'ss'],
    safeRetryHint: 'Watch out for TWO pairs of double consonants near the end!',
    mnemonicTip: 'Two R’s and two S’s — emba-RR-a-SS!',
  },
  disappear: {
    patternLabel: 'Prefix + Root',
    highlightSubstrings: ['s', 'pp'],
    safeRetryHint: 'Split it into the prefix "dis-" plus the root verb!',
    mnemonicTip: 'DIS + APPEAR: one S in dis-, two P’s in aPPear!',
  },
  recommend: {
    patternLabel: 'Prefix + Double M',
    highlightSubstrings: ['c', 'mm'],
    safeRetryHint: 'Split it into "re-" + "commend" — watch which letter doubles!',
    mnemonicTip: 'RE + COMMEND: one C, two M’s — re-C-o-MM-end!',
  },
  cemetery: {
    patternLabel: 'All-E Vowels',
    highlightSubstrings: ['e'],
    safeRetryHint: 'Every single vowel before the Y is the exact same letter!',
    mnemonicTip: 'All three vowels are E’s — c-E-m-E-t-E-ry!',
  },
  schedule: {
    patternLabel: 'SCH Opening',
    highlightSubstrings: ['sch'],
    safeRetryHint: 'Starts with the same 3 letters as "school"!',
    mnemonicTip: 'Starts with SCH just like your SCH-ool SCH-edule!',
  },
  answer: {
    patternLabel: 'Silent W',
    highlightSubstrings: ['sw'],
    safeRetryHint: 'Listen carefully — there is a quiet consonant hiding before the "-er"!',
    mnemonicTip: 'A silent W hides inside ans-W-er!',
  },
  height: {
    patternLabel: 'EI + Silent GH',
    highlightSubstrings: ['eigh'],
    safeRetryHint: 'Combines an E-before-I vowel pair with a silent consonant duo!',
    mnemonicTip: 'Like "eight" with an H at the front — H-EIGH-T!',
  },
  achieve: {
    patternLabel: 'I Before E',
    highlightSubstrings: ['ie'],
    safeRetryHint: 'Remember the "I before E" rule right before the V!',
    mnemonicTip: 'Put I before E to ach-IE-ve your goals!',
  },
  neighbor: {
    patternLabel: 'EIGH Pattern',
    highlightSubstrings: ['eigh'],
    safeRetryHint: 'Uses the same 4-letter long-A pattern as the number "eight"!',
    mnemonicTip: 'N-EIGH-bor uses the same EIGH pattern as "eight" and "sleigh"!',
  },
  enough: {
    patternLabel: 'OUGH Pattern',
    highlightSubstrings: ['ough'],
    safeRetryHint: 'Ends with a classic 4-letter Old English pattern that sounds like "-uff"!',
    mnemonicTip: 'Spelled en-OUGH (rhymes with tough and rough)!',
  },
  through: {
    patternLabel: 'OUGH Pattern',
    highlightSubstrings: ['ough'],
    safeRetryHint: 'Uses the 4-letter Old English "-ough" ending for the "oo" sound.',
    mnemonicTip: 'Go straight thr-OUGH with the 4-letter O-U-G-H ending!',
  },
  thought: {
    patternLabel: 'Silent GH',
    highlightSubstrings: ['ough'],
    safeRetryHint: 'Watch the silent two-letter pair right before the final T!',
    mnemonicTip: 'Th-OUGH-t shares its OUGH pattern with bought and brought!',
  },
};

interface PatternDetector {
  regex: RegExp;
  label: string;
  safeHint: (match: string) => string;
  fullTip: (word: string, match: string, syllables: string[]) => string;
}

const PATTERN_DETECTORS: PatternDetector[] = [
  {
    regex: /(kn|wr|gn|ps|rh)/i,
    label: 'Silent Starter Pair',
    safeHint: () => 'Watch closely for a silent consonant team at the start or root of this word!',
    fullTip: (word, match) =>
      `Spot the silent consonant pair "${match.toUpperCase()}" in "${word}" — say the quiet letter in your mind as you spell.`,
  },
  {
    regex: /(eigh|ough|augh|igh)/i,
    label: 'Silent GH Team',
    safeHint: () => 'Contains a classic Old English silent-GH letter team!',
    fullTip: (word, match) =>
      `Lock in the "${match.toUpperCase()}" vowel-and-silent-GH team inside "${word}".`,
  },
  {
    regex: /(tion|sion|cious|tious)/i,
    label: 'Classic Latin Ending',
    safeHint: () => 'Listen for a classic Latin "-shun" or "-shus" ending pattern!',
    fullTip: (word, match) =>
      `Break off the classic Latin ending "-${match.toUpperCase()}" so "${word}" feels shorter and easier to spell.`,
  },
  {
    regex: /(ique|ette|eau|esque|eur)/i,
    label: 'French Spelling Pattern',
    safeHint: () => 'Keep an eye out for a graceful French letter combination!',
    fullTip: (word, match) =>
      `Borrowed from French — remember the signature "${match.toUpperCase()}" spelling cluster in "${word}".`,
  },
  {
    regex: /(ph|ch)/i,
    label: 'Greek Consonant Digraph',
    safeHint: () => 'Contains a two-letter consonant team that makes a single crisp sound!',
    fullTip: (word, match) =>
      `Remember the two-letter team "${match.toUpperCase()}" inside "${word}" (often from Greek roots!).`,
  },
  {
    regex: /(bb|cc|dd|ff|gg|ll|mm|nn|pp|rr|ss|tt|zz)/i,
    label: 'Double Consonant Spot',
    safeHint: () => 'Watch out for twin double consonants tucked inside this word!',
    fullTip: (word, match) =>
      `Picture twin "${match.toUpperCase()}" letters standing side by side inside "${word}".`,
  },
  {
    regex: /(ie|ei)/i,
    label: 'IE / EI Vowel Order',
    safeHint: () => 'Double-check the exact order of the I and E vowels in this word!',
    fullTip: (word, match) =>
      `Zoom in on the "${match.toUpperCase()}" vowel order inside "${word}" before locking in your answer.`,
  },
  {
    regex: /(ence|ance|ible|able|ment)/i,
    label: 'Suffix Pattern',
    safeHint: () => 'Split the base word from its suffix ending to keep the vowels clear!',
    fullTip: (word, match) =>
      `Separate the root from the "-${match.toUpperCase()}" suffix so the vowel in "${word}" sticks in memory.`,
  },
  {
    regex: /(qu|ck|dge|tch|mb)/i,
    label: 'Consonant Blend',
    safeHint: () => 'Listen for a special multi-letter consonant team!',
    fullTip: (word, match) =>
      `Keep the "${match.toUpperCase()}" letter team together as one unit when spelling "${word}".`,
  },
];

function findSubstringIndices(lowerWord: string, substrings: string[]): number[] {
  const indexSet = new Set<number>();
  for (const sub of substrings) {
    const cleanSub = sub.toLowerCase();
    if (!cleanSub) continue;
    let pos = lowerWord.indexOf(cleanSub);
    while (pos !== -1) {
      for (let i = pos; i < pos + cleanSub.length; i++) {
        indexSet.add(i);
      }
      pos = lowerWord.indexOf(cleanSub, pos + 1);
    }
  }
  return Array.from(indexSet).sort((a, b) => a - b);
}

/**
 * Generates an instant, 100% offline visual & phonetic memory trick for any English spelling word.
 */
export function generateSpellingMemoryTrick(entry: WordEntry): OfflineMemoryTrick {
  const word = entry.word;
  const lower = word.toLowerCase();
  const syllableString = entry.syllables || splitSyllables(word);
  const syllableChunks = syllableString
    .split(/[·•-]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const safeChunks = syllableChunks.length > 0 ? syllableChunks : [lower];

  // 1. Check curated classic mnemonic bank first
  const curated = CURATED_MNEMONICS[lower];
  if (curated) {
    const trickyIndices = findSubstringIndices(lower, curated.highlightSubstrings);
    return {
      word,
      syllableChunks: safeChunks,
      trickyIndices,
      patternLabel: curated.patternLabel,
      safeRetryHint: curated.safeRetryHint,
      mnemonicTip: curated.mnemonicTip,
      spokenSummary: `Memory trick for ${word}. ${curated.mnemonicTip}`,
    };
  }

  // 2. Deterministic orthographic pattern detection
  for (const detector of PATTERN_DETECTORS) {
    const match = lower.match(detector.regex);
    if (match && match[1]) {
      const trickyIndices = findSubstringIndices(lower, [match[1]]);
      const tip = detector.fullTip(word, match[1], safeChunks);
      return {
        word,
        syllableChunks: safeChunks,
        trickyIndices,
        patternLabel: detector.label,
        safeRetryHint: detector.safeHint(match[1]),
        mnemonicTip: tip,
        spokenSummary: `Memory trick for ${word}. ${tip}`,
      };
    }
  }

  // 3. Fallback: syllable-rhythm chunking trick
  const rhythmText =
    safeChunks.length > 1
      ? `Tap out ${safeChunks.length} steady beats as you spell: ${safeChunks.join(' - ').toUpperCase()}.`
      : `Sound out all ${word.length} letters smoothly from start to finish: ${word.split('').join(' - ').toUpperCase()}.`;

  const vowelIndices: number[] = [];
  for (let i = 0; i < lower.length; i++) {
    if ('aeiouy'.includes(lower[i])) vowelIndices.push(i);
  }

  return {
    word,
    syllableChunks: safeChunks,
    trickyIndices: vowelIndices,
    patternLabel: safeChunks.length > 1 ? 'Syllable Beat Rhythm' : 'Sound-It-Out Vowel Map',
    safeRetryHint:
      safeChunks.length > 1
        ? `Break it into ${safeChunks.length} clear syllable beats and spell one beat at a time!`
        : `Listen closely to the ${vowelIndices.length} vowel sound${vowelIndices.length === 1 ? '' : 's'} in this ${word.length}-letter word.`,
    mnemonicTip: rhythmText,
    spokenSummary: `Memory trick for ${word}. ${rhythmText}`,
  };
}

/**
 * Generates a deterministic Firestore-safe wordId for a parent-entered custom school word.
 */
export function makeCustomWordId(rawWord: string): string {
  const clean = rawWord.toLowerCase().replace(/[^a-z]/g, '');
  const existing = wordByLowercase.get(clean);
  if (existing) return existing.id;
  return `cw_${clean.slice(0, 48)}`;
}

/**
 * Resolves any parent custom word into a complete WordEntry offline.
 * Prefers the built-in 4,000-word Merriam-Webster lexicon when an exact match exists,
 * and falls back to MeadowBee's deterministic linguistic enricher otherwise.
 */
export function resolveCustomWordEntry(
  item: CustomWordItem,
  fallbackTier: BeeTier = 'one_bee',
  index = 0
): WordEntry {
  const cleaned = item.word.trim().toLowerCase().replace(/[^a-z]/g, '');
  const matched = wordByLowercase.get(cleaned);
  const customHint = item.customHint?.trim();

  if (matched) {
    if (!customHint) {
      return { ...matched, isSchoolStudyList: true };
    }
    return {
      ...matched,
      sentence: customHint.toLowerCase().includes(matched.word.toLowerCase())
        ? customHint
        : `${customHint} (Example: ${matched.sentence})`,
      isSchoolStudyList: true,
    };
  }

  const enriched = enrichWordEntry(cleaned || 'meadow', fallbackTier, 9000 + index);
  return {
    ...enriched,
    id: makeCustomWordId(cleaned || 'meadow'),
    definition: customHint ? customHint : enriched.definition,
    sentence: customHint
      ? customHint.toLowerCase().includes(enriched.word.toLowerCase())
        ? customHint
        : `School list clue: ${customHint}`
      : enriched.sentence,
    isSchoolStudyList: true,
  };
}

/**
 * Resolves all words in a CustomWordList into playable WordEntry objects.
 */
export function getCustomListEntries(
  list: CustomWordList,
  fallbackTier: BeeTier = 'one_bee'
): WordEntry[] {
  return list.words.map((item, idx) => resolveCustomWordEntry(item, fallbackTier, idx));
}

export const MAX_CUSTOM_LIST_WORDS = 100;
export const MINI_ROUND_SIZE = 10;

export interface ParsedWordImportResult {
  items: CustomWordItem[];
  matchedDictionaryCount: number;
  enrichedOfflineCount: number;
  skippedCount: number;
  truncatedCount: number;
}

/**
 * Minimal RFC-4180-aware single CSV row splitter supporting quoted commas and escaped quotes.
 */
function parseCsvRow(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

const HEADER_KEYWORDS = new Set([
  'word',
  'words',
  'spelling',
  'spellingword',
  'spellingwords',
  'term',
  'vocabulary',
  'vocab',
  'item',
  'entry',
  'hint',
  'clue',
  'definition',
  'sentence',
  'meaning',
  'notes',
  'number',
  'no',
  '#',
]);

function isLikelyHeaderRow(cells: string[]): boolean {
  if (cells.length === 0) return false;
  const normalized = cells
    .map((c) => c.toLowerCase().replace(/[^a-z#]/g, ''))
    .filter(Boolean);
  if (normalized.length === 0) return false;
  // A single word like "word" on row 1 followed by more rows or multi-column header like "word,hint"
  if (normalized.length >= 2) {
    return HEADER_KEYWORDS.has(normalized[0]) && HEADER_KEYWORDS.has(normalized[1]);
  }
  return ['word', 'words', 'spellingword', 'spellingwords', 'vocabulary'].includes(normalized[0]);
}

function stripLeadingListNumber(raw: string): string {
  return raw.replace(/^\s*(?:#?\d+\s*[.):\-–—]\s*|[-*•]\s+)/, '').trim();
}

/**
 * Parses pasted text OR uploaded .csv / .txt file content 100% offline.
 * Supports:
 * - RFC-4180 CSV rows (`word,hint` or `"photosynthesis","how plants make food"` or `1,rhythm,hint`)
 * - Tab-separated TSV rows
 * - Numbered or bulleted lists (`1. separate`, `2) necessary`)
 * - Dash hints (`necessary - 1 collar and 2 sleeves`)
 * - Plain comma-, semicolon-, or newline-separated word lists
 * Deduplicates case-insensitively and caps at 100 words with full summary counts.
 */
export function parseSchoolWordInput(rawText: string): ParsedWordImportResult {
  const cleanedRaw = rawText.replace(/^\uFEFF/, '');
  const rawLines = cleanedRaw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const items: CustomWordItem[] = [];
  let matchedDictionaryCount = 0;
  let enrichedOfflineCount = 0;
  let skippedCount = 0;
  let truncatedCount = 0;

  const tryAddEntry = (rawWordPart: string, rawHintPart = '') => {
    const cleanWord = stripLeadingListNumber(rawWordPart)
      .toLowerCase()
      .replace(/[^a-z]/g, '')
      .slice(0, 32);
    if (cleanWord.length < 2) {
      skippedCount += 1;
      return;
    }
    if (seen.has(cleanWord)) {
      skippedCount += 1;
      return;
    }
    if (items.length >= MAX_CUSTOM_LIST_WORDS) {
      truncatedCount += 1;
      return;
    }
    seen.add(cleanWord);
    const cleanHint = rawHintPart.replace(/^["']|["']$/g, '').trim().slice(0, 140);
    items.push(cleanHint ? { word: cleanWord, customHint: cleanHint } : { word: cleanWord });
    if (wordByLowercase.has(cleanWord)) {
      matchedDictionaryCount += 1;
    } else {
      enrichedOfflineCount += 1;
    }
  };

  // Detect whether multi-line CSV/TSV format is being used (e.g., header row or quoted 2-column rows)
  const firstRowTab = rawLines[0] ? parseCsvRow(rawLines[0], '\t') : [];
  const firstRowComma = rawLines[0] ? parseCsvRow(rawLines[0], ',') : [];
  const looksLikeHeaderTab = rawLines.length > 1 && isLikelyHeaderRow(firstRowTab);
  const looksLikeHeaderComma = rawLines.length > 1 && isLikelyHeaderRow(firstRowComma);

  for (let lineIdx = 0; lineIdx < rawLines.length; lineIdx++) {
    const line = rawLines[lineIdx];

    if (lineIdx === 0 && (looksLikeHeaderTab || looksLikeHeaderComma)) {
      continue;
    }

    // 1. Tab-separated line: word \t hint (or index \t word \t hint)
    if (line.includes('\t')) {
      const cols = parseCsvRow(line, '\t').filter((c, i) => i < 3);
      if (cols.length >= 2 && /^\d+$/.test(cols[0])) {
        tryAddEntry(cols[1], cols[2] || '');
      } else if (cols.length >= 2) {
        tryAddEntry(cols[0], cols[1]);
      } else if (cols[0]) {
        tryAddEntry(cols[0]);
      }
      continue;
    }

    // 2. Dash hint line: `necessary - 1 collar and 2 sleeves`
    const dashIdx = line.indexOf(' - ');
    if (dashIdx >= 0 && !line.startsWith('"')) {
      tryAddEntry(line.slice(0, dashIdx), line.slice(dashIdx + 3));
      continue;
    }

    // 3. Comma-separated line: distinguish CSV `word, hint` vs. flat list `apple, banana, cherry`
    if (line.includes(',')) {
      const cols = parseCsvRow(line, ',');
      if (cols.length >= 2 && /^\d+$/.test(cols[0])) {
        // Numbered CSV row: `1, rhythm, no regular vowels`
        tryAddEntry(cols[1], cols.slice(2).join(', '));
        continue;
      }
      const secondColHasSpace = cols.length === 2 && /\s/.test(cols[1].trim());
      const hasQuotedHint = cols.length === 2 && line.includes('"');
      if (looksLikeHeaderComma || secondColHasSpace || hasQuotedHint) {
        tryAddEntry(cols[0], cols.slice(1).join(', '));
        continue;
      }
      // Otherwise treat as a flat comma-separated list of words on one line
      for (const part of cols) {
        if (part.trim()) tryAddEntry(part);
      }
      continue;
    }

    // 4. Semicolon-separated words
    if (line.includes(';')) {
      const cols = parseCsvRow(line, ';');
      const secondColHasSpace = cols.length === 2 && /\s/.test(cols[1].trim());
      if (secondColHasSpace) {
        tryAddEntry(cols[0], cols[1]);
      } else {
        for (const part of cols) {
          if (part.trim()) tryAddEntry(part);
        }
      }
      continue;
    }

    // 5. Single word per line
    tryAddEntry(line);
  }

  return {
    items,
    matchedDictionaryCount,
    enrichedOfflineCount,
    skippedCount,
    truncatedCount,
  };
}

/**
 * Generates a clean starter CSV template families can open in Excel, Google Sheets, or Notes.
 */
export function buildSampleCsvContent(): string {
  return [
    'word,hint',
    'photosynthesis,"How green plants turn sunlight into food"',
    'chlorophyll,"The green pigment in leaves"',
    'necessary,"1 collar (c) and 2 sleeves (ss)"',
    'separate,"There is a rat hiding inside sep-A-RAT-e"',
    'rhythm,"Rhythm Helps Your Two Hips Move"',
    'calendar,"Ends with -AR like a gold star"',
    'tomorrow,"One M and two R letters"',
    'meadow,"A sunny field of wildflowers"',
    'pollinator,"A bee or butterfly that helps flowers grow"',
    'accomplish,"To finish something you worked hard on"',
    'atmosphere,"The blanket of air around Earth"',
    'curiosity,"Eager desire to learn and explore"',
  ].join('\n');
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Exports any saved CustomWordList back to a clean CSV string.
 */
export function exportCustomListToCsv(list: CustomWordList): string {
  const rows = ['word,hint'];
  for (const item of list.words) {
    rows.push(`${escapeCsvCell(item.word)},${escapeCsvCell(item.customHint || '')}`);
  }
  return rows.join('\n');
}

/**
 * Triggers an offline browser file download for CSV templates or exported word lists.
 */
export function triggerTextDownload(
  filename: string,
  content: string,
  mimeType = 'text/csv;charset=utf-8;'
): void {
  if (typeof window === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Auto-splits any list into 10-word Mini Rounds, plus an "Unmastered Only" smart sprint when helpful.
 */
export function buildMiniRounds(
  entries: WordEntry[],
  progressMap: Record<string, WordProgress>,
  chunkSize: number = MINI_ROUND_SIZE
): Array<{
  id: string;
  label: string;
  subtitle: string;
  entries: WordEntry[];
  masteredCount: number;
  isUnmasteredOnly?: boolean;
}> {
  if (entries.length === 0) return [];
  const rounds: Array<{
    id: string;
    label: string;
    subtitle: string;
    entries: WordEntry[];
    masteredCount: number;
    isUnmasteredOnly?: boolean;
  }> = [];

  const unmastered = entries.filter((e) => progressMap[e.id]?.status !== 'mastered');
  const hasSomeMastered = unmastered.length > 0 && unmastered.length < entries.length;
  if (hasSomeMastered && entries.length > chunkSize) {
    const sprint = unmastered.slice(0, chunkSize);
    rounds.push({
      id: 'unmastered',
      label: 'Unmastered Sprint',
      subtitle: `${sprint.length} tricky word${sprint.length === 1 ? '' : 's'} left`,
      entries: sprint,
      masteredCount: 0,
      isUnmasteredOnly: true,
    });
  }

  for (let start = 0; start < entries.length; start += chunkSize) {
    const slice = entries.slice(start, start + chunkSize);
    const roundNumber = Math.floor(start / chunkSize) + 1;
    const masteredCount = slice.filter((e) => progressMap[e.id]?.status === 'mastered').length;
    rounds.push({
      id: `round_${roundNumber}`,
      label: `Round ${roundNumber}`,
      subtitle: `Words ${start + 1}–${start + slice.length}`,
      entries: slice,
      masteredCount,
    });
  }

  return rounds;
}

/**
 * Returns all custom lists assigned to a specific child (or assigned to 'all').
 */
export function getAssignedSchoolLists(
  lists: CustomWordList[],
  childId: string
): CustomWordList[] {
  return lists.filter((l) => l.childId === 'all' || l.childId === childId);
}

function buildCustomEntryLookup(
  child: ChildProfile,
  customWordLists: CustomWordList[]
): Map<string, { entry: WordEntry; listTitle: string }> {
  const customEntryLookup = new Map<string, { entry: WordEntry; listTitle: string }>();
  for (const list of getAssignedSchoolLists(customWordLists, child.id)) {
    const entries = getCustomListEntries(list, child.activeTier);
    for (const entry of entries) {
      if (!customEntryLookup.has(entry.id)) {
        customEntryLookup.set(entry.id, { entry, listTitle: list.title });
      }
    }
  }
  return customEntryLookup;
}

function resolveWordFromProgress(
  progress: WordProgress,
  customEntryLookup: Map<string, { entry: WordEntry; listTitle: string }>
): { entry: WordEntry | null; sourceLabel: string } {
  let entry = getWordById(progress.wordId) || null;
  let sourceLabel = 'Spelling Bee Bank';
  const customMatch = customEntryLookup.get(progress.wordId);
  if (customMatch) {
    entry = customMatch.entry;
    sourceLabel = `List: ${customMatch.listTitle}`;
  } else if (!entry && progress.word) {
    entry = resolveCustomWordEntry({ word: progress.word }, progress.tier);
    sourceLabel = 'Personal Word';
  }
  return { entry, sourceLabel };
}

/**
 * Deterministic Leitner Spaced-Repetition Deck Builder ("Honeycomb Review").
 * Evaluates existing WordProgress records with zero extra network calls.
 */
export function buildHoneycombReviewDeck(
  child: ChildProfile,
  progressMap: Record<string, WordProgress>,
  customWordLists: CustomWordList[],
  nowMs: number = Date.now()
): HoneycombReviewItem[] {
  const customEntryLookup = buildCustomEntryLookup(child, customWordLists);
  const items: HoneycombReviewItem[] = [];

  for (const progress of Object.values(progressMap)) {
    const mistakesCount = Math.max(0, progress.attempts - progress.correctCount);
    const needsReview =
      Boolean(progress.needsRevision) ||
      progress.lastOutcome === 'wrong' ||
      progress.status === 'practicing' ||
      (mistakesCount > 0 && progress.status !== 'mastered');
    if (!needsReview) continue;

    const { entry, sourceLabel } = resolveWordFromProgress(progress, customEntryLookup);
    if (!entry) continue;

    const hoursSince = Math.max(0, (nowMs - (progress.updatedAtMs || 0)) / (1000 * 60 * 60));
    let urgency: HoneycombReviewUrgency;
    let urgencyLabel: string;

    if (progress.streak <= 0 || progress.needsRevision || progress.lastOutcome === 'wrong') {
      urgency = 'due_now';
      urgencyLabel = 'Due Now · Needs Revision';
    } else if (progress.streak === 1) {
      if (hoursSince >= 12) {
        urgency = 'due_now';
        urgencyLabel = 'Due Now · 12h Check-In';
      } else {
        urgency = 'review_soon';
        urgencyLabel = 'Review Soon · Warming Up';
      }
    } else {
      if (hoursSince >= 48) {
        urgency = 'due_now';
        urgencyLabel = 'Due Now · Final Mastery Check';
      } else {
        urgency = 'almost_mastered';
        urgencyLabel = 'Almost Mastered · 1 More to Go';
      }
    }

    const accuracyPct =
      progress.attempts > 0 ? Math.round((progress.correctCount / progress.attempts) * 100) : 0;

    items.push({
      entry,
      progress,
      urgency,
      urgencyLabel,
      accuracyPct,
      mistakesCount,
      trick: generateSpellingMemoryTrick(entry),
      sourceLabel,
    });
  }

  const order: Record<HoneycombReviewUrgency, number> = {
    due_now: 0,
    almost_mastered: 1,
    review_soon: 2,
  };

  return items.sort((a, b) => {
    if (order[a.urgency] !== order[b.urgency]) return order[a.urgency] - order[b.urgency];
    if (a.accuracyPct !== b.accuracyPct) return a.accuracyPct - b.accuracyPct;
    return b.mistakesCount - a.mistakesCount;
  });
}

/**
 * Builds the active child's complete Answer Revision List (Red / Wrong answers first, then Green / Right answers).
 * Shows the exact answer the child provided alongside the target word and offline Memory Trick.
 */
export function buildKidRevisionList(
  child: ChildProfile,
  progressMap: Record<string, WordProgress>,
  customWordLists: CustomWordList[]
): Array<{
  entry: WordEntry;
  progress: WordProgress;
  isRed: boolean;
  kidAnswer: string;
  wrongAnswer?: string;
  lastMode?: WordProgress['lastMode'];
  accuracyPct: number;
  mistakesCount: number;
  trick: OfflineMemoryTrick;
  sourceLabel: string;
}> {
  const customEntryLookup = buildCustomEntryLookup(child, customWordLists);
  const items: Array<{
    entry: WordEntry;
    progress: WordProgress;
    isRed: boolean;
    kidAnswer: string;
    wrongAnswer?: string;
    lastMode?: WordProgress['lastMode'];
    accuracyPct: number;
    mistakesCount: number;
    trick: OfflineMemoryTrick;
    sourceLabel: string;
  }> = [];

  for (const progress of Object.values(progressMap)) {
    if (progress.attempts <= 0) continue;
    const { entry, sourceLabel } = resolveWordFromProgress(progress, customEntryLookup);
    if (!entry) continue;

    const mistakesCount = Math.max(0, progress.attempts - progress.correctCount);
    const isRed = Boolean(
      progress.needsRevision === true ||
        progress.lastOutcome === 'wrong' ||
        (progress.needsRevision === undefined && mistakesCount > 0 && progress.status !== 'mastered')
    );

    const kidAnswer = isRed
      ? progress.lastWrongAnswer || progress.lastAnswer || ''
      : progress.lastAnswer || entry.word;

    const accuracyPct = Math.round((progress.correctCount / Math.max(1, progress.attempts)) * 100);

    items.push({
      entry,
      progress,
      isRed,
      kidAnswer,
      wrongAnswer: progress.lastWrongAnswer,
      lastMode: progress.lastMode,
      accuracyPct,
      mistakesCount,
      trick: generateSpellingMemoryTrick(entry),
      sourceLabel,
    });
  }

  // Strictly sort Red (wrong) words first (most recently missed / most misses), then Green (right) words (most recent)
  return items.sort((a, b) => {
    if (a.isRed !== b.isRed) return a.isRed ? -1 : 1;
    if (a.isRed && b.isRed) {
      if (b.progress.updatedAtMs !== a.progress.updatedAtMs) {
        return (b.progress.updatedAtMs || 0) - (a.progress.updatedAtMs || 0);
      }
      return b.mistakesCount - a.mistakesCount;
    }
    return (b.progress.updatedAtMs || 0) - (a.progress.updatedAtMs || 0);
  });
}

/**
 * Builds the prioritized word queue for "Start Revision":
 * ALWAYS puts ALL Red (wrong) words first, then Green (right) words next!
 */
export function buildRevisionQueue(
  items: ReturnType<typeof buildKidRevisionList>,
  includeAllRight: boolean
): {
  orderedWords: WordEntry[];
  wrongWords: WordEntry[];
  rightWords: WordEntry[];
  wrongWordIds: string[];
} {
  const wrongItems = items.filter((i) => i.isRed);
  const rightItems = items.filter((i) => !i.isRed);
  const chosenRight = includeAllRight ? rightItems : rightItems.slice(0, 10);

  const wrongWords = wrongItems.map((i) => i.entry);
  const rightWords = chosenRight.map((i) => i.entry);

  return {
    orderedWords: [...wrongWords, ...rightWords],
    wrongWords,
    rightWords,
    wrongWordIds: wrongWords.map((w) => w.id),
  };
}
