import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSpellingDiff, describeSpellingDiff } from './spellingDiff';
import { pickWordOfTheDay } from './wordOfTheDay';
import { buildPrintableHtmlDocument, buildPrintableRows } from './printStudySheet';
import { pickAudioUrlForAccent } from './liveDictionary';
import type { WordEntry } from '../types';

const SAMPLE_WORD: WordEntry = {
  id: 'sample_1',
  word: 'clover',
  tier: 'one_bee',
  listNumber: 1,
  partOfSpeech: 'noun',
  pronunciation: 'KLOH-ver',
  syllables: 'clo-ver',
  definition: 'A small plant with three-part leaves that bees love.',
  sentence: 'The honeybee landed softly on a purple clover in the yard.',
  origin: 'Old English',
  wordHistory: 'From Old English clafre, meaning a plant with split three-part leaves.',
  contentSource: 'curated',
};

test('computeSpellingDiff marks exact matches cleanly', () => {
  const cells = computeSpellingDiff('clover', 'clover');
  assert.equal(cells.every((c) => c.kind === 'match'), true);
  assert.equal(describeSpellingDiff(cells), 'Exact match!');
});

test('computeSpellingDiff detects swapped/substituted letters', () => {
  const cells = computeSpellingDiff('clovor', 'clover');
  const subs = cells.filter((c) => c.kind === 'substitute');
  assert.equal(subs.length, 1);
  assert.equal(subs[0].typed, 'o');
  assert.equal(subs[0].expected, 'e');
  assert.match(describeSpellingDiff(cells), /1 swapped letter/);
});

test('computeSpellingDiff detects missing silent letters cleanly', () => {
  const cells = computeSpellingDiff('rythm', 'rhythm');
  const missing = cells.filter((c) => c.kind === 'missing');
  assert.equal(missing.length, 1);
  assert.equal(missing[0].expected, 'h');
  assert.match(describeSpellingDiff(cells), /1 missing letter/);
});

test('computeSpellingDiff detects extra typed letters cleanly', () => {
  const cells = computeSpellingDiff('cloover', 'clover');
  const extra = cells.filter((c) => c.kind === 'extra');
  assert.equal(extra.length, 1);
  assert.equal(extra[0].typed, 'o');
  assert.match(describeSpellingDiff(cells), /1 extra letter/);
});

test('pickWordOfTheDay returns the same word deterministically for a date and varies across dates', () => {
  const first = pickWordOfTheDay('2026-04-15');
  const second = pickWordOfTheDay('2026-04-15');
  assert.ok(first);
  assert.equal(first?.id, second?.id);

  const ids = new Set(
    ['2026-04-01', '2026-04-02', '2026-04-03', '2026-04-04', '2026-04-05']
      .map((d) => pickWordOfTheDay(d)?.id)
      .filter(Boolean)
  );
  assert.ok(ids.size > 2);
});

test('printStudySheet builds study and quiz HTML documents with masked quiz sentences and escaped HTML', () => {
  const rows = buildPrintableRows([SAMPLE_WORD]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].letterCount, 6);
  assert.ok(rows[0].maskedSentence.includes('______'));

  const studyHtml = buildPrintableHtmlDocument({
    title: 'Daily List',
    subtitle: 'One Bee',
    childName: 'Maya <3',
    mode: 'study',
    includeHistory: true,
    rows,
  });
  assert.ok(studyHtml.includes('Maya &lt;3'));
  assert.ok(studyHtml.includes('clover'));
  assert.ok(studyHtml.includes('From Beuk Studio'));
  assert.ok(!studyHtml.includes('Pronouncer Answer Key'));

  const quizHtml = buildPrintableHtmlDocument({
    title: 'Daily Quiz',
    subtitle: 'One Bee',
    childName: 'Maya',
    mode: 'quiz',
    includeHistory: false,
    rows,
  });
  assert.ok(quizHtml.includes('Write Spelling'));
  assert.ok(quizHtml.includes('Pronouncer Answer Key'));
  assert.ok(quizHtml.includes('______'));
});

test('pickAudioUrlForAccent picks preferred accent URL with graceful fallback', () => {
  const audio = {
    us: 'https://example.com/word-us.mp3',
    uk: 'https://example.com/word-uk.mp3',
    any: 'https://example.com/word-any.mp3',
  };
  assert.equal(pickAudioUrlForAccent(audio, 'us'), audio.us);
  assert.equal(pickAudioUrlForAccent(audio, 'uk'), audio.uk);
  assert.equal(pickAudioUrlForAccent(audio, 'auto'), audio.us);
  assert.equal(pickAudioUrlForAccent({ uk: audio.uk }, 'us'), audio.uk);
  assert.equal(pickAudioUrlForAccent(undefined, 'us'), null);
});
