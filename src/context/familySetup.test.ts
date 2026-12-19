import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emailSignUpProblem, familyGatePhase, isValidParentPin, type FamilyGateInput } from './familySetup';

const base: FamilyGateInput = {
  authReady: true,
  signedIn: true,
  emailVerified: true,
  loadStatus: 'loaded',
  hasParentProfile: true,
  childCount: 1,
};
const phase = (patch: Partial<FamilyGateInput>) => familyGatePhase({ ...base, ...patch });

test('nothing shows before Firebase reports the auth state', () => {
  assert.equal(phase({ authReady: false, signedIn: false, loadStatus: 'idle' }), 'loading');
});

test('signed out sees only the sign-in screen, never a family', () => {
  assert.equal(phase({ signedIn: false, loadStatus: 'idle', hasParentProfile: false, childCount: 0 }), 'signed-out');
  // Even if some stale family data is lying around on the device.
  assert.equal(phase({ signedIn: false, loadStatus: 'idle', childCount: 2 }), 'signed-out');
});

test('signed in, family still loading, nothing cached: wait', () => {
  assert.equal(phase({ loadStatus: 'loading', hasParentProfile: false, childCount: 0 }), 'loading');
});

test('brand-new account gets first-run setup, not a pre-made child', () => {
  assert.equal(phase({ hasParentProfile: false, childCount: 0 }), 'setup');
});

test('parent profile but no children yet (setup abandoned midway): setup again', () => {
  assert.equal(phase({ hasParentProfile: true, childCount: 0 }), 'setup');
});

test('returning parent with children: the app', () => {
  assert.equal(phase({}), 'ready');
});

test('offline with this account cached: the app keeps working', () => {
  assert.equal(phase({ loadStatus: 'failed' }), 'ready');
});

test('offline with nothing cached for this account: say so, do not offer setup', () => {
  // Offering setup here could create a duplicate family once the cloud is reachable.
  assert.equal(phase({ loadStatus: 'failed', hasParentProfile: false, childCount: 0 }), 'offline');
});

test('parent PIN must be exactly 4 digits; no default', () => {
  assert.equal(isValidParentPin('4821'), true);
  for (const bad of ['', '123', '12345', 'abcd', '12 4']) assert.equal(isValidParentPin(bad), false);
});

test('email/password account must verify its email before anything loads', () => {
  assert.equal(phase({ emailVerified: false }), 'verify-email');
  // Even with a cached family on the device: rules would refuse its writes anyway.
  assert.equal(phase({ emailVerified: false, childCount: 2 }), 'verify-email');
  // Signed out still wins.
  assert.equal(phase({ signedIn: false, emailVerified: false, loadStatus: 'idle' }), 'signed-out');
});

test('email sign-up checks: address, length, match', () => {
  assert.equal(emailSignUpProblem('aunt@gmail.com', 'honeybee42', 'honeybee42'), '');
  assert.match(emailSignUpProblem('aunt@', 'honeybee42', 'honeybee42'), /valid email/);
  assert.match(emailSignUpProblem('aunt@gmail.com', 'short', 'short'), /at least 8/);
  assert.match(emailSignUpProblem('aunt@gmail.com', 'honeybee42', 'honeybee43'), /match/);
});
