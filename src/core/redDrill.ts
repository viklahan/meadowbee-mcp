import type { BeeTier, WordProgressSummary } from '../types.js';
import { findCuratedWord, maskSpellingLeak, spellingKey } from './spelling.js';

/**
 * Red word drill scheduling (Leitner-style spaced repetition).
 *
 * The drill never writes to family sync. It reads each Red word's existing progress and
 * schedules it from two facts the MeadowBee app already keeps:
 * - `streak`: correct answers in a row for the word. It picks the review box.
 * - `lastUpdated`: Firestore's updateTime on the word's progress document, used as the
 *   time the word was last practiced.
 *
 * Box 0 (no streak) is due right away, box 1 after 1 day, box 2 after 3 days, box 3+ after
 * 7 days. A missed word drops back to streak 0 in the app, so it comes back immediately.
 */
export const RED_DRILL_INTERVAL_DAYS = [0, 1, 3, 7] as const;

const DAY_MS = 24 * 60 * 60 * 1000;

export function isRedWord(w: WordProgressSummary): boolean {
  return w.needsRevision || w.lastOutcome === 'wrong';
}

export function redDrillBox(streak: number): number {
  const s = Number.isFinite(streak) && streak > 0 ? Math.floor(streak) : 0;
  return Math.min(s, RED_DRILL_INTERVAL_DAYS.length - 1);
}

export interface ScheduledRedWord {
  progress: WordProgressSummary;
  box: number;
  intervalDays: number;
  /** ISO time the word is due again, or undefined when it has never been practiced on record. */
  dueAt?: string;
  isDue: boolean;
  /** Share of attempts answered correctly (0–1), or undefined with no attempts on record. */
  accuracy?: number;
}

function parseTime(raw?: string): number | undefined {
  if (!raw) return undefined;
  const t = Date.parse(raw);
  return Number.isFinite(t) ? t : undefined;
}

export function scheduleRedWord(progress: WordProgressSummary, now: Date): ScheduledRedWord {
  const box = redDrillBox(progress.streak);
  const intervalDays = RED_DRILL_INTERVAL_DAYS[box];
  const last = parseTime(progress.lastUpdated);
  const dueMs = last === undefined ? undefined : last + intervalDays * DAY_MS;
  const accuracy =
    progress.attempts > 0 ? Math.max(0, Math.min(1, progress.correctCount / progress.attempts)) : undefined;
  return {
    progress,
    box,
    intervalDays,
    dueAt: dueMs === undefined ? undefined : new Date(dueMs).toISOString(),
    isDue: dueMs === undefined || dueMs <= now.getTime(),
    accuracy,
  };
}

/** Hardest first: lower box, then lower accuracy, then the word practiced longest ago. */
function compareDue(a: ScheduledRedWord, b: ScheduledRedWord): number {
  if (a.box !== b.box) return a.box - b.box;
  const accA = a.accuracy ?? 0;
  const accB = b.accuracy ?? 0;
  if (accA !== accB) return accA - accB;
  const tA = parseTime(a.progress.lastUpdated) ?? 0;
  const tB = parseTime(b.progress.lastUpdated) ?? 0;
  if (tA !== tB) return tA - tB;
  return a.progress.word.localeCompare(b.progress.word);
}

/** Soonest due first. */
function compareUpcoming(a: ScheduledRedWord, b: ScheduledRedWord): number {
  const dA = parseTime(a.dueAt) ?? 0;
  const dB = parseTime(b.dueAt) ?? 0;
  if (dA !== dB) return dA - dB;
  return compareDue(a, b);
}

export interface RedDrillItem {
  roundNumber: number;
  targetWord: string;
  letterCount: number;
  tier: BeeTier;
  box: number;
  streak: number;
  attempts: number;
  accuracy?: number;
  dueAt?: string;
  /** True when the word was not due yet and only filled an empty slot (includeNotDue). */
  earlyReview: boolean;
  /** The child's last wrong spelling, for the coach only. */
  lastWrongAnswer?: string;
  /** "curated" when the clues below come from MeadowBee's checked word bank, "none" otherwise. */
  clueSource: 'curated' | 'none';
  pronunciation?: string;
  partOfSpeech?: string;
  origin?: string;
  definition?: string;
  maskedSentence?: string;
  maskedWordHistory?: string;
}

export interface RedDrillPlan {
  redWordCount: number;
  dueCount: number;
  items: RedDrillItem[];
  /** Red words not in this round, soonest due first (at most 10). */
  comingUp: Array<{ word: string; box: number; dueAt?: string; isDue: boolean }>;
  /** When the next not-yet-due Red word becomes due, if any. */
  nextDueAt?: string;
}

export function buildRedDrill(
  progress: WordProgressSummary[],
  options: { count: number; includeNotDue?: boolean; excludeWords?: string[]; now?: Date }
): RedDrillPlan {
  const now = options.now ?? new Date();
  const excluded = new Set((options.excludeWords ?? []).map(spellingKey).filter(Boolean));

  // One entry per word, even if the app stored duplicates.
  const seen = new Set<string>();
  const red: ScheduledRedWord[] = [];
  for (const p of progress) {
    if (!isRedWord(p)) continue;
    const key = spellingKey(p.word);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    red.push(scheduleRedWord(p, now));
  }

  const eligible = red.filter((r) => !excluded.has(spellingKey(r.progress.word)));
  const due = eligible.filter((r) => r.isDue).sort(compareDue);
  const notDue = eligible.filter((r) => !r.isDue).sort(compareUpcoming);

  const picked: Array<{ s: ScheduledRedWord; early: boolean }> = due
    .slice(0, options.count)
    .map((s) => ({ s, early: false }));
  if (options.includeNotDue && picked.length < options.count) {
    for (const s of notDue.slice(0, options.count - picked.length)) picked.push({ s, early: true });
  }

  const pickedKeys = new Set(picked.map(({ s }) => spellingKey(s.progress.word)));
  const rest = eligible
    .filter((r) => !pickedKeys.has(spellingKey(r.progress.word)))
    .sort(compareUpcoming);

  return {
    redWordCount: red.length,
    dueCount: red.filter((r) => r.isDue).length,
    items: picked.map(({ s, early }, idx) => toDrillItem(s, early, idx + 1)),
    comingUp: rest.slice(0, 10).map((r) => ({
      word: r.progress.word,
      box: r.box,
      dueAt: r.dueAt,
      isDue: r.isDue,
    })),
    nextDueAt: notDue.find((r) => !pickedKeys.has(spellingKey(r.progress.word)))?.dueAt,
  };
}

function toDrillItem(s: ScheduledRedWord, earlyReview: boolean, roundNumber: number): RedDrillItem {
  const p = s.progress;
  const base = {
    roundNumber,
    targetWord: p.word,
    letterCount: spellingKey(p.word).length || p.word.trim().length,
    tier: p.tier,
    box: s.box,
    streak: p.streak,
    attempts: p.attempts,
    ...(s.accuracy !== undefined ? { accuracy: Math.round(s.accuracy * 100) / 100 } : {}),
    ...(s.dueAt ? { dueAt: s.dueAt } : {}),
    earlyReview,
    ...(p.lastWrongAnswer ? { lastWrongAnswer: p.lastWrongAnswer } : {}),
  };

  // Clues only ever come from the curated word bank. A word the family added themselves has
  // no checked sentence or history, so none is given rather than one being made up.
  const curated = findCuratedWord(p.word);
  if (!curated) return { ...base, clueSource: 'none' };
  return {
    ...base,
    clueSource: 'curated',
    pronunciation: curated.pronunciation,
    partOfSpeech: curated.partOfSpeech,
    origin: curated.origin,
    definition: curated.definition,
    maskedSentence: maskSpellingLeak(curated.sentence, curated.word),
    maskedWordHistory: maskSpellingLeak(curated.wordHistory, curated.word),
  };
}
