import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSpokenSpelling } from './speechEngine.ts';

// Spelled-out input that MUST keep passing no matter how strict the whole-word rule gets.
const spelled: Array<[transcript: string, target: string]> = [
  ['c l o v e r', 'clover'],
  ['clover c l o v e r', 'clover'], // say-spell habit
  ['c l o v e r clover', 'clover'], // spell-say habit
  ['see el oh vee ee are', 'clover'], // letter names as words
  ['m e a d o w', 'meadow'],
  ['double you a t e r', 'water'],
  ['b a double l o o n', 'balloon'],
  ['um c l o v e r', 'clover'], // filler stripped
  ['C-L-O-V-E-R', 'clover'],
];

for (const [transcript, target] of spelled) {
  test(`spelled: "${transcript}" -> ${target}`, () => {
    assert.equal(parseSpokenSpelling(transcript, target), target);
  });
}

test('wrong spelling stays wrong', () => {
  assert.notEqual(parseSpokenSpelling('c l o v e e r', 'clover'), 'clover');
});

test('empty / punctuation-only transcript parses to empty', () => {
  assert.equal(parseSpokenSpelling('', 'clover'), '');
  assert.equal(parseSpokenSpelling('...', 'clover'), '');
});
