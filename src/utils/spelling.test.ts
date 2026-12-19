import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isAcceptedSpelling, spellingKey } from './spelling';

test('spellingKey folds accents, case, spaces, hyphens and apostrophes', () => {
  assert.equal(spellingKey('château'), 'chateau');
  assert.equal(spellingKey('Taedium Vitae'), 'taediumvitae');
  assert.equal(spellingKey('sci-fi'), 'scifi');
  assert.equal(spellingKey("tam-o'-shanter"), 'tamoshanter');
  assert.equal(spellingKey('danzón'), 'danzon');
});

test('alternate spellings printed in the list are accepted', () => {
  const entry = { word: 'behavior', alternateSpellings: ['behaviour'] };
  assert.equal(isAcceptedSpelling('behavior', entry), true);
  assert.equal(isAcceptedSpelling('BEHAVIOUR', entry), true);
  assert.equal(isAcceptedSpelling('behavor', entry), false);
});

test('empty or letterless attempts are never correct', () => {
  const entry = { word: 'clover' };
  assert.equal(isAcceptedSpelling('', entry), false);
  assert.equal(isAcceptedSpelling(' - ', entry), false);
});
