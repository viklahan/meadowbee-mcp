import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { buildOfficialEntries, officialWordId, type OfficialListFile } from './officialList';
import { mergeWordSources } from './wordBank';
import type { WordEntry } from '../types';

const fixture: OfficialListFile = {
  source: 'fixture',
  tiers: {
    one_bee: [
      { word: 'behavior', variants: ['behaviour'], page: 1 },
      { word: 'avalanche', variants: [], page: 1 },
    ],
    two_bee: [{ word: 'bolivar', variants: [], page: 9, sourceNote: 'need to add' }],
    three_bee: [{ word: 'taedium vitae', variants: [], page: 30 }],
  },
};

test('official entries carry only printed data: every clue field is blank', () => {
  const entries = buildOfficialEntries(fixture);
  assert.equal(entries.length, 4);
  for (const e of entries) {
    assert.equal(e.contentSource, 'official');
    for (const f of ['definition', 'partOfSpeech', 'pronunciation', 'origin', 'wordHistory', 'sentence', 'syllables'] as const) {
      assert.equal(e[f], '', `${e.word}.${f} must stay blank`);
    }
  }
  assert.deepEqual(entries[0].alternateSpellings, ['behaviour']);
  assert.equal(entries.find((e) => e.word === 'bolivar')?.sourceNote, 'need to add');
  assert.equal(officialWordId('taedium vitae'), 'woc_taediumvitae');
});

test('a hand-written word on the official list keeps its id but takes the official tier', () => {
  const curated = {
    id: 'w_0042_avalanche', word: 'avalanche', tier: 'two_bee', listNumber: 7, partOfSpeech: 'noun',
    syllables: 'av·a·lanche', pronunciation: 'AV-uh-lanch', origin: 'French', wordHistory: 'x',
    definition: 'a mass of snow', sentence: 'An avalanche roared.', contentSource: 'curated',
  } satisfies WordEntry;
  const extra = { ...curated, id: 'w_0001_clover', word: 'clover', tier: 'one_bee' } satisfies WordEntry;
  const merged = mergeWordSources([curated, extra], buildOfficialEntries(fixture));
  const av = merged.find((w) => w.word === 'avalanche')!;
  assert.equal(av.id, 'w_0042_avalanche');
  assert.equal(av.tier, 'one_bee');
  assert.equal(av.definition, 'a mass of snow');
  assert.equal(merged.filter((w) => w.word === 'avalanche').length, 1);
  // official first in source order, hand-written extras after, tiers in order
  assert.deepEqual(
    merged.map((w) => w.word),
    ['behavior', 'avalanche', 'clover', 'bolivar', 'taedium vitae']
  );
});

const PRIVATE = 'data/private/woc-2027.json';
test('the real 2027 list (when present locally) has exactly 4,000 unique words', { skip: !existsSync(PRIVATE) }, () => {
  const file = JSON.parse(readFileSync(PRIVATE, 'utf-8')) as OfficialListFile;
  const entries = buildOfficialEntries(file);
  const byTier = { one_bee: 0, two_bee: 0, three_bee: 0 };
  for (const e of entries) byTier[e.tier]++;
  assert.equal(entries.length, 4000);
  assert.deepEqual(byTier, { one_bee: 1000, two_bee: 2000, three_bee: 1000 });
  assert.equal(new Set(entries.map((e) => e.id)).size, 4000);
  for (const e of entries) assert.match(e.id, /^[a-zA-Z0-9_-]{1,64}$/, `firestore-safe id for ${e.word}`);
});

test('applyMwClues fills from MW, records blocked words, leaves unfetched ones alone', async () => {
  const { applyMwClues, buildOfficialEntries } = await import('./officialList');
  const entries = buildOfficialEntries({
    source: 'test',
    tiers: {
      one_bee: [
        { word: 'zorble', variants: [], page: 1 },
        { word: 'zorbles', variants: [], page: 1 },
        { word: 'qwyx', variants: [], page: 1 },
        { word: 'unfetched', variants: [], page: 1 },
      ],
      two_bee: [],
      three_bee: [],
    },
  });
  const at = '2026-12-17T00:00:00.000Z';
  const base = { ref: 'sd4' as const, fetchedAt: at, mwId: 'zorble', partOfSpeech: 'verb', etymology: 'made up', definition: 'to test' };
  const [head, stem, blocked, none] = applyMwClues(entries, {
    source: 'test',
    generatedAt: at,
    words: {
      woc_zorble: { status: 'filled', ...base, matchType: 'headword', matchedHeadword: 'zorble', pronunciation: 'ˈzȯr-bəl', syllables: 'zor·ble', sentence: 'we zorble' },
      woc_zorbles: { status: 'filled', ...base, matchType: 'stem', matchedHeadword: 'zorble', pronunciation: '', syllables: '', sentence: '' },
      woc_qwyx: { status: 'blocked', refs: ['sd4', 'sd2'], fetchedAt: at, reason: 'no-match', suggestions: ['quix'] },
    },
  });
  assert.equal(head.definition, 'to test');
  assert.equal(head.wordHistory, 'made up');
  assert.equal(head.origin, '');
  assert.equal(head.clueSource?.status, 'filled');
  assert.equal(head.clueSource?.headword, undefined);
  assert.equal(head.contentSource, 'official');
  assert.equal(stem.clueSource?.headword, 'zorble');
  assert.equal(blocked.definition, '');
  assert.equal(blocked.clueSource?.status, 'blocked');
  assert.equal(blocked.clueSource!.dictionary, "Merriam-Webster's School or Elementary Dictionary");
  assert.equal(none.clueSource, undefined);
  assert.equal(none.definition, '');
});
