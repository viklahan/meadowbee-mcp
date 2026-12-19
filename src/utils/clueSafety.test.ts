import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { WordEntry } from '../types';
import { formatWordHistory, getExampleSentence, maskSpellingLeak } from './clueSafety';

function makeEntry(overrides: Partial<WordEntry> = {}): WordEntry {
  return {
    id: 'woc_abaft',
    word: 'abaft',
    tier: 'one_bee',
    listNumber: 1,
    partOfSpeech: 'adverb',
    syllables: 'a·baft',
    pronunciation: 'ə-ˈbaft',
    origin: '',
    wordHistory: 'Middle English, from a- + baft “in the rear,” from Old English bæftan, from be “by” + æftan “behind”',
    definition: 'toward or at the stern of a ship',
    sentence: '',
    contentSource: 'official',
    ...overrides,
  };
}

test('formatWordHistory removes garbled etymology symbols and never leaks target word in quiz mode', () => {
  const entry = makeEntry();
  const res = formatWordHistory(entry, { quizMode: true });
  assert.equal(res.hasHistory, true);
  assert.equal(res.heading, 'History of the Word · Middle English');
  assert.doesNotMatch(res.text, /abaft/i);
  assert.doesNotMatch(res.text, /baft/i);
  assert.doesNotMatch(res.text, /[æþð+]/);
  assert.match(res.text, /Middle English/);
  assert.match(res.text, /Old English/);
  assert.match(res.text, /in the rear/);
  assert.match(res.text, /behind/);
});

test('formatWordHistory masks curated prose and foreign citations in quiz mode', () => {
  const entry = makeEntry({
    id: 'w_0002_meadow',
    word: 'meadow',
    origin: 'Old English',
    wordHistory: 'Old English mǣdwe, describing a grassy meadow mowed for sweet hay.',
    contentSource: 'curated',
  });
  const res = formatWordHistory(entry, { quizMode: true });
  assert.equal(res.hasHistory, true);
  assert.doesNotMatch(res.text, /meadow/i);
  assert.doesNotMatch(res.text, /mǣdwe|maedwe/i);
  assert.match(res.text, /From Old English/);
});

test('getExampleSentence always produces a speakable sentence and masks the word in quiz mode', () => {
  const entry = makeEntry({ sentence: '' });
  const res = getExampleSentence(entry);
  assert.equal(res.isFallback, true);
  assert.match(res.raw, /\babaft\b/i);
  assert.doesNotMatch(res.masked, /\babaft\b/i);
  assert.match(res.masked, /______/);
  assert.match(res.masked, /toward or at the stern of a ship/);
});

test('getExampleSentence preserves curated/MW sentences and masks alternates', () => {
  const entry = makeEntry({
    word: 'behavior',
    alternateSpellings: ['behaviour'],
    sentence: 'Good behaviour is always appreciated.',
  });
  const res = getExampleSentence(entry);
  assert.equal(res.isFallback, false);
  assert.doesNotMatch(res.masked, /behavio/i);
  assert.match(res.masked, /______/);
});

test('maskSpellingLeak hides inflected forms too', () => {
  assert.equal(maskSpellingLeak('She gardened in the gardens.', 'garden'), 'She ______ in the ______.');
});
