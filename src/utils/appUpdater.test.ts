import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCacheBustedUpgradeUrl,
  isNewerBuild,
  parseVersionManifest,
  shouldAttemptUpgrade,
  stripUpgradeQueryParam,
  UPGRADE_GUARD_COOLDOWN_MS,
} from './appUpdater';

test('parseVersionManifest validates buildNumber and tolerates optional fields', () => {
  assert.deepEqual(
    parseVersionManifest({
      buildNumber: 6,
      stamp: '20261218.1730',
      builtAt: '2026-12-18T17:30:00.000Z',
      shortSha: 'abc1234',
    }),
    {
      buildNumber: 6,
      stamp: '20261218.1730',
      builtAt: '2026-12-18T17:30:00.000Z',
      shortSha: 'abc1234',
    }
  );
  assert.deepEqual(parseVersionManifest({ buildNumber: 7 }), {
    buildNumber: 7,
    stamp: '',
    builtAt: '',
    shortSha: '',
  });
  assert.equal(parseVersionManifest(null), null);
  assert.equal(parseVersionManifest({ buildNumber: 0 }), null);
  assert.equal(parseVersionManifest({ buildNumber: -1 }), null);
  assert.equal(parseVersionManifest({ buildNumber: 'abc' }), null);
});

test('isNewerBuild returns true strictly when server build exceeds running build', () => {
  assert.equal(isNewerBuild(5, 6), true);
  assert.equal(isNewerBuild(6, 6), false);
  assert.equal(isNewerBuild(6, 5), false);
  assert.equal(isNewerBuild(6, Number.NaN), false);
});

test('shouldAttemptUpgrade prevents reload loops within cooldown and allows newer targets', () => {
  const now = 1_700_000_000_000;
  assert.equal(shouldAttemptUpgrade(null, 6, now), true);
  // Same target within cooldown -> blocked
  assert.equal(
    shouldAttemptUpgrade({ targetBuild: 6, attemptedAtMs: now - 5_000 }, 6, now),
    false
  );
  // Same target after cooldown -> allowed again
  assert.equal(
    shouldAttemptUpgrade(
      { targetBuild: 6, attemptedAtMs: now - UPGRADE_GUARD_COOLDOWN_MS - 1 },
      6,
      now
    ),
    true
  );
  // Newer build supersedes prior guard immediately
  assert.equal(
    shouldAttemptUpgrade({ targetBuild: 6, attemptedAtMs: now - 1_000 }, 7, now),
    true
  );
});

test('buildCacheBustedUpgradeUrl and stripUpgradeQueryParam round-trip cleanly while preserving other params', () => {
  const busted = buildCacheBustedUpgradeUrl('https://meadowbee.amplify.app/?stickers=free#top', 10);
  assert.equal(busted, 'https://meadowbee.amplify.app/?stickers=free&_mbv=10#top');
  assert.equal(stripUpgradeQueryParam(busted), 'https://meadowbee.amplify.app/?stickers=free#top');
  assert.equal(stripUpgradeQueryParam('https://meadowbee.amplify.app/?stickers=free'), null);
});
