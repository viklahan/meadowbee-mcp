import type { WordEntry } from '../types';
import { getTodayDateKey } from '../data/badgesAndRanks';
import { WORD_BANK } from '../data/wordBank';

export const WORD_OF_THE_DAY_BONUS = 25;

export interface WordOfDayChildAttempt {
  childId: string;
  childName: string;
  avatarId: string;
  solved: boolean;
  attempts: number;
  lastAnswer: string;
  completedAtMs: number;
}

export interface WordOfDayState {
  dateKey: string;
  wordId: string;
  results: Record<string, WordOfDayChildAttempt>;
}

const STORAGE_PREFIX = 'meadowbee_wotd_v1_';

function stableHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Deterministically picks one engaging shared Family Word of the Day for today's local date.
 * Prefers Two-Bee or curated words with rich clues so siblings of different ages can enjoy it.
 */
export function pickWordOfTheDay(dateKey: string = getTodayDateKey()): WordEntry | null {
  if (!WORD_BANK.length) return null;

  const preferred = WORD_BANK.filter(
    (w) =>
      w.word.length >= 5 &&
      w.word.length <= 12 &&
      (w.tier === 'two_bee' || w.contentSource === 'curated')
  );
  const pool = preferred.length >= 10 ? preferred : WORD_BANK;
  const idx = stableHash(`meadowbee-wotd-${dateKey}`) % pool.length;
  return pool[idx] ?? WORD_BANK[0];
}

export function loadWordOfDayState(
  familyKey: string,
  dateKey: string,
  wordId: string
): WordOfDayState {
  const fallback: WordOfDayState = { dateKey, wordId, results: {} };
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${familyKey || 'local'}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as WordOfDayState;
    if (!parsed || parsed.dateKey !== dateKey || parsed.wordId !== wordId) return fallback;
    return {
      dateKey,
      wordId,
      results: parsed.results && typeof parsed.results === 'object' ? parsed.results : {},
    };
  } catch {
    return fallback;
  }
}

export function saveWordOfDayAttempt(
  familyKey: string,
  dateKey: string,
  wordId: string,
  attempt: WordOfDayChildAttempt
): WordOfDayState {
  const current = loadWordOfDayState(familyKey, dateKey, wordId);
  const next: WordOfDayState = {
    dateKey,
    wordId,
    results: {
      ...current.results,
      [attempt.childId]: attempt,
    },
  };
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(`${STORAGE_PREFIX}${familyKey || 'local'}`, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }
  return next;
}
