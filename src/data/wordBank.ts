import type { BeeTier, ChildProfile, WordEntry, WordProgress } from '../types';
import { getTodayDateKey } from './badgesAndRanks';
import { FEATURED_WORDS, type CuratedWordSeed } from './featuredWords';
import { buildRawTierLists } from './lexiconRaw';
import { enrichWordEntry } from './wordEnricher';
import { spellingKey } from '../utils/spelling';

const featuredMap = new Map<string, CuratedWordSeed>();
const featuredOne: string[] = [];
const featuredTwo: string[] = [];
const featuredThree: string[] = [];

for (const item of FEATURED_WORDS) {
  const key = item.word.toLowerCase();
  featuredMap.set(key, item);
  if (item.tier === 'one_bee') featuredOne.push(key);
  else if (item.tier === 'two_bee') featuredTwo.push(key);
  else featuredThree.push(key);
}

const rawTiers = buildRawTierLists(featuredOne, featuredTwo, featuredThree);

/**
 * Only words whose content is real (contentSource 'curated') are shown to the child.
 * The ~3,900 'generated' entries carry template/regex placeholder definitions,
 * parts of speech, pronunciations and origins — practicing on those would teach wrong
 * answers to the exact questions a speller may ask the pronouncer. Flip to true only
 * for debugging; the real fix is importing a sourced list (see docs/WORD_SOURCES.md).
 */
export const INCLUDE_GENERATED_WORDS = false;

const curatedWords: WordEntry[] = [];
let generatedHidden = 0;

let globalIndex = 0;

function pushTier(words: string[], tier: BeeTier) {
  for (const w of words) {
    const curated = featuredMap.get(w);
    // Index is still consumed for every word so IDs (w_0001_clover…) stay stable for
    // progress already saved on devices and in Firestore.
    // A curated entry's own tier wins: the raw lexicon de-dupes first-come, which filed
    // e.g. "flamingo"/"gondola" (curated Two Bee) under One Bee.
    const entry = enrichWordEntry(w, curated?.tier ?? tier, globalIndex++, curated);
    if (entry.contentSource === 'generated' && !INCLUDE_GENERATED_WORDS) {
      generatedHidden++;
      continue;
    }
    curatedWords.push(entry);
  }
}

pushTier(rawTiers.oneBee, 'one_bee');
pushTier(rawTiers.twoBee, 'two_bee');
pushTier(rawTiers.threeBee, 'three_bee');

/**
 * Combines the hand-written words with the official list (when present).
 * - A hand-written word that is also official keeps its id (saved progress survives) but
 *   takes the official tier and alternate spellings: the official list is authoritative.
 * - Each tier lists official words first, in source order, then hand-written extras.
 */
export function mergeWordSources(curated: WordEntry[], official: WordEntry[]): WordEntry[] {
  const curatedByKey = new Map(curated.map((w) => [spellingKey(w.word), w]));
  const used = new Set<string>();
  const merged: WordEntry[] = [];
  for (const o of official) {
    const key = spellingKey(o.word);
    const c = curatedByKey.get(key);
    if (c) {
      used.add(key);
      merged.push({
        ...c,
        tier: o.tier,
        listNumber: o.listNumber,
        alternateSpellings: o.alternateSpellings,
        ...(o.sourceNote ? { sourceNote: o.sourceNote } : {}),
      });
    } else {
      merged.push(o);
    }
  }
  for (const c of curated) if (!used.has(spellingKey(c.word))) merged.push(c);
  const tierOrder: BeeTier[] = ['one_bee', 'two_bee', 'three_bee'];
  // Stable sort by tier keeps source order inside each tier.
  return merged
    .map((w, i) => ({ w, i }))
    .sort((a, b) => tierOrder.indexOf(a.w.tier) - tierOrder.indexOf(b.w.tier) || a.i - b.i)
    .map(({ w }) => w);
}

/**
 * Official-list loading state. The list itself is downloaded after sign-in
 * (officialListRemote.ts); until then the bank holds only the hand-written words.
 * - idle/loading: not settled yet. Practice views wait, so no progress is written
 *   against the hand-written stand-in while an allow-listed account's list is coming.
 * - loaded: official words installed. not-listed: this account isn't invited.
 * - offline: couldn't reach Firestore and no copy on this device.
 */
export type OfficialListStatus = 'idle' | 'loading' | 'loaded' | 'not-listed' | 'offline';

export interface OfficialListInfo {
  year: string;
  count: number;
}

export interface WordBankState {
  status: OfficialListStatus;
  info: OfficialListInfo | null;
  /** Bumped on every change, for useMemo deps and useSyncExternalStore. */
  version: number;
}

// The exports below are live: arrays are refilled in place and `let` bindings are
// reassigned by installOfficialList(), so module-level readers always see the current bank.
// React components re-render through useWordBank() (src/hooks/useWordBank.ts).
export const WORD_BANK: WordEntry[] = [];
export const WORD_BANK_BY_TIER: Record<BeeTier, WordEntry[]> = { one_bee: [], two_bee: [], three_bee: [] };
const byId = new Map<string, WordEntry>();

/** Official list metadata for UI copy, or null when no official list is installed. */
export let OFFICIAL_LIST_INFO: OfficialListInfo | null = null;
/** Honest one-line description of what the bank holds, for footers and headers. */
export let WORD_LIST_SUMMARY = '';
export let TOTAL_WORD_COUNT = 0;
/** How many placeholder-content words are hidden (for honest UI copy). */
export const HIDDEN_GENERATED_WORD_COUNT = generatedHidden;

let state: WordBankState = { status: 'idle', info: null, version: 0 };
const listeners = new Set<() => void>();

function rebuild(official: { year: string; entries: WordEntry[] } | null) {
  const all = mergeWordSources(curatedWords, official?.entries ?? []);
  WORD_BANK.length = 0;
  byId.clear();
  WORD_BANK_BY_TIER.one_bee = [];
  WORD_BANK_BY_TIER.two_bee = [];
  WORD_BANK_BY_TIER.three_bee = [];
  for (const w of all) {
    WORD_BANK.push(w);
    byId.set(w.id, w);
    WORD_BANK_BY_TIER[w.tier].push(w);
  }
  OFFICIAL_LIST_INFO = official ? { year: official.year, count: official.entries.length } : null;
  TOTAL_WORD_COUNT = all.length;
  WORD_LIST_SUMMARY = OFFICIAL_LIST_INFO
    ? `${OFFICIAL_LIST_INFO.count.toLocaleString()} official ${OFFICIAL_LIST_INFO.year} Words of the Champions words` +
      (all.length > OFFICIAL_LIST_INFO.count
        ? ` + ${(all.length - OFFICIAL_LIST_INFO.count).toLocaleString()} hand-written extras`
        : '')
    : `${all.length} hand-written practice words`;
}

rebuild(null);

function emit(next: Omit<WordBankState, 'version'>) {
  state = { ...next, version: state.version + 1 };
  for (const fn of listeners) fn();
}

/** Installs the official list (status 'loaded'), or removes it (any other status). */
export function installOfficialList(
  official: { year: string; entries: WordEntry[] } | null,
  status: OfficialListStatus = official ? 'loaded' : 'not-listed'
) {
  rebuild(official);
  emit({ status: official ? 'loaded' : status, info: OFFICIAL_LIST_INFO });
}

/** Changes only the status (e.g. 'loading'), keeping whatever words are installed. */
export function setOfficialListStatus(status: OfficialListStatus) {
  if (status === state.status) return;
  emit({ status, info: OFFICIAL_LIST_INFO });
}

export function getWordBankState(): WordBankState {
  return state;
}

export function subscribeWordBank(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** True once loading has settled one way or another (practice views may start). */
export function isWordBankSettled(status: OfficialListStatus): boolean {
  return status !== 'idle' && status !== 'loading';
}

export function getWordById(id: string): WordEntry | undefined {
  return byId.get(id);
}

export function getTierCounts(): Record<BeeTier, number> {
  return {
    one_bee: WORD_BANK_BY_TIER.one_bee.length,
    two_bee: WORD_BANK_BY_TIER.two_bee.length,
    three_bee: WORD_BANK_BY_TIER.three_bee.length,
  };
}

/**
 * Deterministically builds a child's personalized Daily Word List:
 * 1. Parent-assigned focus words (highest priority)
 * 2. Spaced-repetition words currently in 'practicing' status
 * 3. Unseen words from the child's active Bee tier (starting from School Study List)
 */
export function buildDailyWordList(
  child: ChildProfile,
  progressMap: Record<string, WordProgress>
): WordEntry[] {
  const goal = child.dailyGoal;
  const chosen: WordEntry[] = [];
  const chosenIds = new Set<string>();

  const pushIfNew = (entry: WordEntry | undefined) => {
    if (!entry || chosenIds.has(entry.id) || chosen.length >= goal) return;
    chosenIds.add(entry.id);
    chosen.push(entry);
  };

  // 1. Parent-assigned focus words
  for (const wordId of child.focusWordIds) {
    pushIfNew(byId.get(wordId));
  }

  // 1b. Words already completed TODAY stay on today's list (with their check-marks).
  // Without this, a word mastered on its first try drops out at step 3 and a new word
  // slides in, so the list reshuffles under the child and never "finishes".
  if (child.dailyCompletedDate === getTodayDateKey()) {
    for (const wordId of child.dailyCompletedWordIds) {
      pushIfNew(byId.get(wordId));
    }
  }

  // 2. Words needing review ('practicing' in active tier first, then any tier)
  const practicingWords = Object.values(progressMap)
    .filter((p) => p.status === 'practicing')
    .sort((a, b) => {
      const aTierMatch = a.tier === child.activeTier ? 0 : 1;
      const bTierMatch = b.tier === child.activeTier ? 0 : 1;
      if (aTierMatch !== bTierMatch) return aTierMatch - bTierMatch;
      return a.correctCount / Math.max(1, a.attempts) - b.correctCount / Math.max(1, b.attempts);
    });

  for (const p of practicingWords) {
    if (chosen.length >= Math.min(goal, Math.ceil(goal * 0.5) + child.focusWordIds.length)) break;
    pushIfNew(byId.get(p.wordId));
  }

  // 3. Fresh unseen words from the child's active Bee tier
  const tierWords = WORD_BANK_BY_TIER[child.activeTier];
  for (const entry of tierWords) {
    if (chosen.length >= goal) break;
    const prog = progressMap[entry.id];
    if (!prog || prog.status !== 'mastered') {
      pushIfNew(entry);
    }
  }

  // 4. Fallback if child mastered everything in tier
  for (const entry of tierWords) {
    if (chosen.length >= goal) break;
    pushIfNew(entry);
  }

  return chosen;
}
