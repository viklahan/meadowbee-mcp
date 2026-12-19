import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { WordEntry } from '../types';
import {
  assembleChunks,
  chunkEntries,
  hasGoogleProvider,
  isCacheFresh,
  isPermissionDenied,
  OFFICIAL_LIST_RECHECK_INTERVAL_MS,
} from './officialListChunks.ts';
import { buildOfficialEntries, officialWordId } from './officialList.ts';
import {
  getTierCounts,
  getWordBankState,
  getWordById,
  installOfficialList,
  isWordBankSettled,
  OFFICIAL_LIST_INFO,
  subscribeWordBank,
  TOTAL_WORD_COUNT,
  WORD_BANK,
  WORD_BANK_BY_TIER,
} from './wordBank.ts';

// Made-up words only: the real list is copyrighted and never enters the repo.
const fake = buildOfficialEntries({
  source: 'test',
  tiers: {
    one_bee: [{ word: 'zibbet', variants: [], page: 1 }, { word: 'clover', variants: [], page: 1 }],
    two_bee: [{ word: 'quonkle', variants: ['quonkel'], page: 2 }],
    three_bee: [{ word: 'flimbrake', variants: [], page: 3 }],
  },
});

test('chunks round-trip through assembleChunks in order', () => {
  const chunks = chunkEntries(fake, 400);
  assert.ok(chunks.length > 1, 'small target should force several chunks');
  const docs = chunks.map((entries, index) => ({ index, entries })).reverse();
  const meta = { year: '2027', version: 'v', entryCount: fake.length, chunkCount: chunks.length };
  assert.deepEqual(assembleChunks(meta, docs), fake);
});

test('assembleChunks refuses missing, extra or miscounted chunks', () => {
  const chunks = chunkEntries(fake, 400).map((entries, index) => ({ index, entries }));
  const meta = { year: '2027', version: 'v', entryCount: fake.length, chunkCount: chunks.length };
  assert.equal(assembleChunks(meta, chunks.slice(1)), null);
  assert.equal(assembleChunks(meta, [...chunks.slice(0, -1), undefined]), null);
  assert.equal(assembleChunks({ ...meta, entryCount: fake.length + 1 }, chunks), null);
});

test('chunks stay under the target size', () => {
  for (const c of chunkEntries(fake, 400)) {
    assert.ok(new TextEncoder().encode(JSON.stringify(c)).length <= 400);
  }
});

test('permission-denied is recognised in both error code styles', () => {
  assert.equal(isPermissionDenied({ code: 'permission-denied' }), true);
  assert.equal(isPermissionDenied({ code: 'firestore/permission-denied' }), true);
  assert.equal(isPermissionDenied({ code: 'unavailable' }), false);
  assert.equal(isPermissionDenied(null), false);
});

test('installing the official list merges it in, and removing it restores the 90 words', () => {
  const before = getTierCounts();
  const clover = WORD_BANK.find((w) => w.word === 'clover') as WordEntry;
  let notified = 0;
  const off = subscribeWordBank(() => notified++);

  installOfficialList({ year: '2027', entries: fake });
  const s = getWordBankState();
  assert.equal(s.status, 'loaded');
  assert.deepEqual(OFFICIAL_LIST_INFO, { year: '2027', count: 4 });
  // clover is hand-written AND official: keeps its saved-progress id, takes the official tier
  assert.equal(getWordById('w_0001_clover')?.tier, 'one_bee');
  assert.equal(WORD_BANK.filter((w) => w.word === 'clover').length, 1);
  assert.ok(getWordById(officialWordId('zibbet')));
  // official words lead their tier
  assert.equal(WORD_BANK_BY_TIER.two_bee[0].word, 'quonkle');
  assert.equal(TOTAL_WORD_COUNT, 90 + 3);

  installOfficialList(null, 'not-listed');
  assert.equal(getWordBankState().status, 'not-listed');
  assert.equal(OFFICIAL_LIST_INFO, null);
  assert.deepEqual(getTierCounts(), before);
  assert.equal(getWordById('w_0001_clover')?.tier, clover.tier);
  assert.equal(getWordById(officialWordId('zibbet')), undefined);
  assert.equal(notified, 2);
  off();
});

test('practice waits only while the list is unsettled', () => {
  assert.equal(isWordBankSettled('idle'), false);
  assert.equal(isWordBankSettled('loading'), false);
  for (const s of ['loaded', 'not-listed', 'offline'] as const) assert.equal(isWordBankSettled(s), true);
});

test('official word ids ignore case and punctuation, so progress survives list years', () => {
  assert.equal(officialWordId('Zibbet'), officialWordId('zibbet'));
});

test('isCacheFresh skips Firestore checks within the 7-day window and refreshes after expiry', () => {
  const now = 1_750_000_000_000;
  assert.equal(isCacheFresh(undefined, now), false);
  assert.equal(isCacheFresh(0, now), false);
  assert.equal(isCacheFresh(now - 1_000, now), true);
  assert.equal(isCacheFresh(now - (OFFICIAL_LIST_RECHECK_INTERVAL_MS - 1), now), true);
  assert.equal(isCacheFresh(now - OFFICIAL_LIST_RECHECK_INTERVAL_MS, now), false);
  // Future clock skew should safely trigger a check rather than staying pinned forever
  assert.equal(isCacheFresh(now + 60_000, now), false);
});

test('hasGoogleProvider detects google.com among Firebase provider IDs', () => {
  assert.equal(hasGoogleProvider(['google.com']), true);
  assert.equal(hasGoogleProvider(['password', 'google.com']), true);
  assert.equal(hasGoogleProvider(['password']), false);
  assert.equal(hasGoogleProvider([]), false);
});
