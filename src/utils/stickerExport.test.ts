import test from 'node:test';
import assert from 'node:assert/strict';
import { GIVEAWAY_STICKERS, STICKER_PACK_COUNTS } from '../data/stickerPack';
import {
  buildPrintableStickerSheetHtml,
  escapeHtml,
  slugifyStickerName,
} from './stickerExport';

test('GIVEAWAY_STICKERS contains all 6 MeadowBee characters and 6 meadow/badge stickers with unique IDs', () => {
  assert.equal(GIVEAWAY_STICKERS.length, 12);
  assert.equal(STICKER_PACK_COUNTS.characters, 6);
  assert.equal(STICKER_PACK_COUNTS.meadow, 6);

  const ids = new Set(GIVEAWAY_STICKERS.map((s) => s.id));
  assert.equal(ids.size, 12);

  const characterNames = GIVEAWAY_STICKERS.filter((s) => s.category === 'characters').map(
    (s) => s.name
  );
  assert.deepEqual(characterNames, [
    'Zinnia Bee',
    'Clover Bunny',
    'Sunny Chick',
    'Pippin Fox',
    'Bluebell Owl',
    'Daisy Lamb',
  ]);
});

test('slugifyStickerName produces clean URL- and filename-safe slugs', () => {
  assert.equal(slugifyStickerName('Clover Bunny!'), 'clover-bunny');
  assert.equal(slugifyStickerName('  Myra & Friends  '), 'myra-friends');
  assert.equal(slugifyStickerName('***'), 'sticker');
});

test('buildPrintableStickerSheetHtml escapes HTML in personalized headers and includes cut guides & spelling words', () => {
  assert.equal(
    escapeHtml('<script>alert("x")</script>'),
    '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'
  );

  const html = buildPrintableStickerSheetHtml(
    GIVEAWAY_STICKERS.slice(0, 3),
    {
      recipientName: 'Myra & <Friends>',
      showLabels: true,
      showCutGuides: true,
    },
    'https://meadowbee.amplify.app'
  );

  assert.ok(html.includes('Myra &amp; &lt;Friends&gt;’s MeadowBee Sticker Pack'));
  assert.ok(html.includes('https://meadowbee.amplify.app/src/assets/images/'));
  assert.ok(html.includes('cut-guide'));
  assert.ok(html.includes('C-L-O-V-E-R'));
});

test('buildPrintableStickerSheetHtml omits captions and cut guides when disabled', () => {
  const html = buildPrintableStickerSheetHtml(GIVEAWAY_STICKERS.slice(0, 2), {
    showLabels: false,
    showCutGuides: false,
  });

  assert.ok(!html.includes('<div class="caption">'));
  assert.ok(!html.includes('class="cell cut-guide"'));
});
