import crypto from 'node:crypto';
import type { CuratedWord } from '../types.js';
import { CURATED_WORDS } from '../data/curatedWords.js';
import { spellingKey } from './spelling.js';

const CURATED_PREFIX = 'qz1_';
const DRILL_PREFIX = 'qzd_';
const DRILL_SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const MAX_DRILL_SESSIONS = 1000;

const curatedIndexByKey = new Map<string, number>();
CURATED_WORDS.forEach((entry, index) => {
  curatedIndexByKey.set(spellingKey(entry.word), index);
});

interface DrillQuizSession {
  words: string[];
  expiresAt: number;
}

const drillSessions = new Map<string, DrillQuizSession>();

function pruneDrillSessions(now: number): void {
  for (const [id, session] of drillSessions) {
    if (session.expiresAt <= now) {
      drillSessions.delete(id);
    }
  }
  while (drillSessions.size >= MAX_DRILL_SESSIONS) {
    const oldestKey = drillSessions.keys().next().value;
    if (!oldestKey) break;
    drillSessions.delete(oldestKey);
  }
}

/**
 * Encodes a list of curated words into a stateless, opaque quiz ID (`qz1_...`).
 * Because the ID stores XOR-obfuscated indices into the compiled CURATED_WORDS table,
 * the AI client cannot accidentally read or leak target spellings from the token,
 * and grading via `meadowbee_check_spelling` works reliably across stateless HTTP requests.
 */
export function createCuratedQuizSession(words: CuratedWord[]): string {
  const mask = crypto.randomBytes(1)[0];
  const bytes: number[] = [mask];

  for (const w of words) {
    const idx = curatedIndexByKey.get(spellingKey(w.word));
    if (idx === undefined || idx > 0xffff) {
      // Fallback to in-memory session if a word is somehow outside the curated table.
      return createDrillQuizSession(words.map((item) => item.word));
    }
    bytes.push(((idx >> 8) & 0xff) ^ mask, (idx & 0xff) ^ mask);
  }

  return `${CURATED_PREFIX}${Buffer.from(bytes).toString('hex')}`;
}

/**
 * Stores a server-side quiz session for custom/Red-word drill rounds (`qzd_...`)
 * so `meadowbee_check_spelling` can grade attempts by `quizId` + `roundNumber`.
 */
export function createDrillQuizSession(words: string[], now = Date.now()): string {
  pruneDrillSessions(now);
  const id = `${DRILL_PREFIX}${crypto.randomBytes(10).toString('hex')}`;
  drillSessions.set(id, {
    words: [...words],
    expiresAt: now + DRILL_SESSION_TTL_MS,
  });
  return id;
}

/**
 * Resolves the target word for a 1-based `roundNumber` inside a `quizId`.
 * Returns `null` if the ID is malformed, expired, or `roundNumber` is out of bounds.
 */
export function resolveQuizWord(quizIdRaw: string, roundNumber = 1, now = Date.now()): string | null {
  const quizId = quizIdRaw.trim();
  if (!Number.isInteger(roundNumber) || roundNumber < 1) return null;

  if (quizId.startsWith(CURATED_PREFIX)) {
    const hex = quizId.slice(CURATED_PREFIX.length);
    if (!/^[0-9a-f]+$/i.test(hex) || hex.length < 6 || hex.length % 2 !== 0) {
      return null;
    }
    const buf = Buffer.from(hex, 'hex');
    if (buf.length < 3 || (buf.length - 1) % 2 !== 0) return null;

    const wordCount = (buf.length - 1) / 2;
    if (roundNumber > wordCount) return null;

    const mask = buf[0];
    const offset = 1 + (roundNumber - 1) * 2;
    const idx = (((buf[offset] ^ mask) << 8) | (buf[offset + 1] ^ mask)) >>> 0;
    return CURATED_WORDS[idx]?.word ?? null;
  }

  if (quizId.startsWith(DRILL_PREFIX)) {
    const session = drillSessions.get(quizId);
    if (!session) return null;
    if (session.expiresAt <= now) {
      drillSessions.delete(quizId);
      return null;
    }
    return session.words[roundNumber - 1] ?? null;
  }

  return null;
}

/** Test helper to clear in-memory drill sessions between test cases. */
export function resetDrillQuizSessions(): void {
  drillSessions.clear();
}
