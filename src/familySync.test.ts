/**
 * Family sync tool tests. Every Firestore and Secure Token call is served by a mocked
 * global fetch, so these tests never touch the network or a real Firebase project.
 */
import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createMeadowBeeMcpServer } from './server.js';
import { resolveFamilyAuthFromEnv } from './core/firestoreClient.js';
import { resetSharedBonusPointsGuard } from './core/bonusGuard.js';
import type { FamilyAuthContext } from './types.js';

const PROJECT = 'meadow-test';
const PARENT = 'parent_1';
const DOC_ROOT = `projects/${PROJECT}/databases/(default)/documents`;
const REST_BASE = `https://firestore.googleapis.com/v1/${DOC_ROOT}`;
const COMMIT_URL = `https://firestore.googleapis.com/v1/${DOC_ROOT}:commit`;

const LINKED: Partial<FamilyAuthContext> = {
  projectId: PROJECT,
  parentUid: PARENT,
  idToken: 'id-token-abc',
  databaseId: '(default)',
};

const FAMILY_ENV_KEYS = [
  'MEADOWBEE_FIREBASE_ID_TOKEN',
  'MEADOWBEE_PARENT_UID',
  'MEADOWBEE_FIREBASE_REFRESH_TOKEN',
  'FIREBASE_PROJECT_ID',
  'FIREBASE_DATABASE_ID',
  'FIREBASE_API_KEY',
  'MCP_PUBLIC_ONLY',
];

// ── fetch mock ──

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

let calls: RecordedCall[] = [];
let responder: Responder;
const realFetch = globalThis.fetch;
const savedEnv: Record<string, string | undefined> = {};

function json(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

beforeEach(() => {
  resetSharedBonusPointsGuard();
  calls = [];
  responder = (call) => {
    throw new Error(`Unexpected fetch in test: ${call.method} ${call.url}`);
  };
  for (const key of FAMILY_ENV_KEYS) {
    savedEnv[key] = process.env[key];
    delete process.env[key];
  }
  globalThis.fetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
    const headers: Record<string, string> = {};
    new Headers(init.headers).forEach((v, k) => {
      headers[k] = v;
    });
    const call: RecordedCall = {
      url: String(input),
      method: (init.method ?? 'GET').toUpperCase(),
      headers,
      body: init.body === undefined || init.body === null ? undefined : String(init.body),
    };
    calls.push(call);
    return responder(call);
  }) as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = realFetch;
  for (const key of FAMILY_ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
});

// ── Firestore fixture helpers ──

function fsValue(val: unknown): Record<string, unknown> {
  if (val === null) return { nullValue: null };
  if (typeof val === 'string') return { stringValue: val };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  throw new Error(`fixture helper does not encode ${typeof val}`);
}

function fsDoc(path: string, fields: Record<string, unknown>, updateTime?: string) {
  return {
    name: `${DOC_ROOT}/${path}`,
    fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, fsValue(v)])),
    ...(updateTime ? { updateTime } : {}),
  };
}

// ── MCP client helpers ──

async function connect(auth: Partial<FamilyAuthContext> = LINKED) {
  const server = createMeadowBeeMcpServer({ auth, publicOnly: false });
  const client = new Client({ name: 'family-sync-test', version: '1.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  return {
    client,
    close: async () => {
      await client.close();
      await server.close();
    },
  };
}

interface ToolResult {
  isError: boolean;
  text: string;
}

async function callTool(
  auth: Partial<FamilyAuthContext>,
  name: string,
  args: Record<string, unknown> = {}
): Promise<ToolResult> {
  const { client, close } = await connect(auth);
  try {
    const res = await client.callTool({ name, arguments: args });
    const text = (res.content as Array<{ text: string }>)[0]?.text ?? '';
    return { isError: Boolean(res.isError), text };
  } finally {
    await close();
  }
}

function okJson<T>(res: ToolResult): T {
  assert.equal(res.isError, false, `tool returned an error: ${res.text}`);
  return JSON.parse(res.text) as T;
}

function commitBody(call: RecordedCall) {
  assert.equal(call.method, 'POST');
  assert.equal(call.url, COMMIT_URL);
  return JSON.parse(call.body ?? '{}') as {
    writes: Array<{
      update: { name: string; fields: Record<string, Record<string, unknown>> };
      updateMask?: { fieldPaths: string[] };
      updateTransforms?: Array<{ fieldPath: string; setToServerValue: string }>;
    }>;
  };
}

// ── Unlinked: no tool touches the network ──

test('every family tool returns the not-linked guide and makes no network call when sync is unconfigured', async () => {
  const unlinked: Partial<FamilyAuthContext> = { projectId: undefined, parentUid: undefined, idToken: undefined };
  const cases: Array<[string, Record<string, unknown>]> = [
    ['meadowbee_get_family_summary', {}],
    ['meadowbee_get_kid_progress', { childId: 'kid_1' }],
    ['meadowbee_start_red_word_drill', { childId: 'kid_1' }],
    ['meadowbee_create_custom_word_list', { title: 'Week 1', words: ['clover'] }],
    ['meadowbee_list_family_wishes', {}],
    ['meadowbee_manage_family_wish', { action: 'approve_claim', claimId: 'claim_1' }],
    ['meadowbee_award_bonus_points', { childId: 'kid_1', bonusPoints: 20 }],
  ];
  for (const [name, args] of cases) {
    const res = await callTool(unlinked, name, args);
    assert.equal(res.isError, false, name);
    assert.match(res.text, /not linked/i, name);
  }
  assert.equal(calls.length, 0);
});

test('refresh token without an API key is not treated as linked', async () => {
  const res = await callTool(
    { projectId: PROJECT, parentUid: PARENT, idToken: undefined, refreshToken: 'refresh-xyz', apiKey: undefined },
    'meadowbee_get_family_summary'
  );
  assert.match(res.text, /not linked/i);
  assert.equal(calls.length, 0);
});

// ── Read tools ──

test('get_family_summary reads children with the bearer token and computes spendable points and rank', async () => {
  responder = () =>
    json({
      documents: [
        fsDoc(`users/${PARENT}/children/kid_1`, {
          name: 'Ivy',
          age: 9,
          avatarId: 'clover',
          activeTier: 'two_bee',
          dailyGoal: 15,
          points: 500,
          spentPoints: 120,
          todayPoints: 30,
          streakDays: 4,
          bestCombo: 7,
          lastPracticeDate: '2026-12-18',
        }),
        // Overspent child with mostly missing fields falls back to defaults.
        fsDoc(`users/${PARENT}/children/kid_2`, { points: 10, spentPoints: 50 }),
      ],
    });

  const out = okJson<{
    kidCount: number;
    children: Array<Record<string, unknown>>;
  }>(await callTool(LINKED, 'meadowbee_get_family_summary'));

  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[0].url, `${REST_BASE}/users/${PARENT}/children?pageSize=25`);
  assert.equal(calls[0].headers.authorization, 'Bearer id-token-abc');

  assert.equal(out.kidCount, 2);
  const [ivy, kid2] = out.children;
  assert.equal(ivy.id, 'kid_1');
  assert.equal(ivy.name, 'Ivy');
  assert.equal(ivy.activeTier, 'two_bee');
  assert.equal(ivy.lifetimePoints, 500);
  assert.equal(ivy.spendablePoints, 380);
  assert.equal(ivy.streakDays, 4);
  assert.equal(typeof ivy.meadowRank, 'string');

  assert.equal(kid2.id, 'kid_2');
  assert.equal(kid2.name, 'Speller');
  assert.equal(kid2.age, 8);
  assert.equal(kid2.activeTier, 'one_bee');
  assert.equal(kid2.dailyGoal, 10);
  assert.equal(kid2.spendablePoints, 0, 'spendable points never go negative');
});

test('get_family_summary targets a named Firestore database when one is configured', async () => {
  responder = () => json({});
  const out = okJson<{ kidCount: number }>(
    await callTool({ ...LINKED, databaseId: 'meadowbee-prod' }, 'meadowbee_get_family_summary')
  );
  assert.equal(out.kidCount, 0);
  assert.equal(
    calls[0].url,
    `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/meadowbee-prod/documents/users/${PARENT}/children?pageSize=25`
  );
});

test('get_kid_progress totals words and filters Red words by needsRevision or a wrong last outcome', async () => {
  const base = `users/${PARENT}/children/kid_1/wordProgress`;
  responder = () =>
    json({
      documents: [
        fsDoc(`${base}/w1`, { word: 'clover', status: 'mastered', attempts: 5, correctCount: 5 }),
        fsDoc(`${base}/w2`, { word: 'ribbon', status: 'practicing', needsRevision: true, lastWrongAnswer: 'ribon' }),
        fsDoc(`${base}/w3`, { word: 'meadow', status: 'practicing', lastOutcome: 'wrong' }),
        fsDoc(`${base}/w4`, { word: 'lantern', status: 'practicing', lastOutcome: 'correct' }),
      ],
    });

  const all = okJson<{
    totals: Record<string, number>;
    words: Array<{ wordId: string; word: string; lastWrongAnswer?: string }>;
  }>(await callTool(LINKED, 'meadowbee_get_kid_progress', { childId: 'kid_1' }));

  assert.equal(calls[0].url, `${REST_BASE}/${base}?pageSize=200`);
  assert.deepEqual(all.totals, { trackedWords: 4, mastered: 1, practicing: 3, needsRedRevision: 2 });
  assert.equal(all.words.length, 4);
  assert.equal(all.words[0].wordId, 'w1', 'wordId falls back to the document id');
  assert.equal(all.words[1].lastWrongAnswer, 'ribon');

  const red = okJson<{ words: Array<{ word: string }> }>(
    await callTool(LINKED, 'meadowbee_get_kid_progress', { childId: 'kid_1', onlyMissedRedWords: true })
  );
  assert.deepEqual(
    red.words.map((w) => w.word),
    ['ribbon', 'meadow']
  );
});

test('get_kid_progress rejects a path-traversal childId before any request', async () => {
  const res = await callTool(LINKED, 'meadowbee_get_kid_progress', { childId: '../other_parent' });
  assert.equal(res.isError, true);
  assert.match(res.text, /Invalid childId/);
  assert.equal(calls.length, 0);
});

test('list_family_wishes reads both collections and splits active wishes and pending claims', async () => {
  responder = (call) => {
    if (call.url === `${REST_BASE}/users/${PARENT}/customRewards?pageSize=50`) {
      return json({
        documents: [
          fsDoc(`users/${PARENT}/customRewards/wish_a`, { title: 'Movie night', costPoints: 200, iconKind: 'movie', active: true }),
          fsDoc(`users/${PARENT}/customRewards/wish_b`, { title: 'Retired wish', active: false }),
          fsDoc(`users/${PARENT}/customRewards/wish_c`, { title: 'No active flag' }),
        ],
      });
    }
    if (call.url === `${REST_BASE}/users/${PARENT}/rewardClaims?pageSize=50`) {
      return json({
        documents: [
          fsDoc(`users/${PARENT}/rewardClaims/c1`, { childId: 'kid_1', rewardTitle: 'Movie night', costPoints: 200, status: 'pending' }),
          fsDoc(`users/${PARENT}/rewardClaims/c2`, { childId: 'kid_1', status: 'approved' }),
          fsDoc(`users/${PARENT}/rewardClaims/c3`, { childId: 'kid_2' }),
        ],
      });
    }
    throw new Error(`unexpected ${call.url}`);
  };

  const out = okJson<{
    activeWishes: Array<{ id: string; costPoints: number }>;
    pendingClaims: Array<{ id: string }>;
    recentClaims: unknown[];
  }>(await callTool(LINKED, 'meadowbee_list_family_wishes'));

  assert.equal(calls.length, 2);
  assert.ok(calls.every((c) => c.headers.authorization === 'Bearer id-token-abc'));
  assert.deepEqual(
    out.activeWishes.map((w) => w.id),
    ['wish_a', 'wish_c'],
    'wishes without an active flag count as active'
  );
  assert.equal(out.activeWishes[1].costPoints, 100, 'missing cost defaults to 100');
  assert.deepEqual(
    out.pendingClaims.map((c) => c.id),
    ['c1', 'c3'],
    'claims without a status count as pending'
  );
  assert.equal(out.recentClaims.length, 3);
});

// ── Write tool: create_custom_word_list ──

test('create_custom_word_list commits a trimmed, de-duplicated list with server timestamps', async () => {
  responder = () => json({ writeResults: [{}] });

  const out = okJson<{ synced: boolean; listId: string; wordCount: number; childId: string; testDate: string }>(
    await callTool(LINKED, 'meadowbee_create_custom_word_list', {
      title: '  Week 14 Science  ',
      childId: 'kid_1',
      words: [' orbit ', 'comet', 'orbit', '   ', 'nebula'],
      testDate: '2027-01-08',
    })
  );

  assert.equal(calls.length, 1);
  assert.equal(calls[0].headers.authorization, 'Bearer id-token-abc');
  const body = commitBody(calls[0]);
  assert.equal(body.writes.length, 1);
  const write = body.writes[0];

  assert.match(out.listId, /^mcp_[a-z0-9]+_[a-z0-9]{1,5}$/);
  assert.equal(write.update.name, `${DOC_ROOT}/users/${PARENT}/customWordLists/${out.listId}`);
  assert.equal(out.synced, true);
  assert.equal(out.wordCount, 3);
  assert.equal(out.testDate, '2027-01-08');

  const f = write.update.fields;
  assert.deepEqual(f.ownerId, { stringValue: PARENT });
  assert.deepEqual(f.title, { stringValue: 'Week 14 Science' });
  assert.deepEqual(f.childId, { stringValue: 'kid_1' });
  assert.deepEqual(f.createdBy, { stringValue: 'parent' });
  assert.deepEqual(f.testDate, { stringValue: '2027-01-08' });
  assert.deepEqual(f.words, {
    arrayValue: {
      values: ['orbit', 'comet', 'nebula'].map((w) => ({ mapValue: { fields: { word: { stringValue: w } } } })),
    },
  });
  assert.equal(write.updateMask, undefined, 'a new list is a full-document write');
  assert.deepEqual(write.updateTransforms, [
    { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
    { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
  ]);
});

test('create_custom_word_list defaults to sharing with all children and a blank test date', async () => {
  responder = () => json({});
  okJson(await callTool(LINKED, 'meadowbee_create_custom_word_list', { title: 'Shared', words: ['clover'] }));
  const f = commitBody(calls[0]).writes[0].update.fields;
  assert.deepEqual(f.childId, { stringValue: 'all' });
  assert.deepEqual(f.testDate, { stringValue: '' });
});

test('create_custom_word_list refuses lists with no real words and unsafe child ids without writing', async () => {
  const blank = await callTool(LINKED, 'meadowbee_create_custom_word_list', { title: 'Empty', words: ['   ', ' '] });
  assert.equal(blank.isError, true);
  assert.match(blank.text, /at least one valid spelling word/);

  const unsafe = await callTool(LINKED, 'meadowbee_create_custom_word_list', {
    title: 'Sneaky',
    childId: 'kid/../../x',
    words: ['clover'],
  });
  assert.equal(unsafe.isError, true);
  assert.match(unsafe.text, /Invalid childId/);
  assert.equal(calls.length, 0);
});

test('create_custom_word_list supports dryRun preview, punctuation normalization, case-insensitive dedupe, and up to 1,000 words', async () => {
  const preview = okJson<{
    preview: boolean;
    synced: boolean;
    willOverwriteExisting: boolean;
    wordCount: number;
    words: string[];
    removedCount: number;
    duplicateCount: number;
  }>(
    await callTool(LINKED, 'meadowbee_create_custom_word_list', {
      title: 'Week 15 Preview',
      childId: 'kid_1',
      words: ['1. Orbit,', '- orbit!', '  • nebula. ', '---', '   '],
      dryRun: true,
    })
  );
  assert.equal(calls.length, 0, 'dryRun must not write to Firestore');
  assert.equal(preview.preview, true);
  assert.equal(preview.synced, false);
  assert.equal(preview.willOverwriteExisting, false);
  assert.deepEqual(preview.words, ['Orbit', 'nebula']);
  assert.equal(preview.wordCount, 2);
  assert.equal(preview.duplicateCount, 1);
  assert.equal(preview.removedCount, 2);

  // Supports lists larger than the old 100-word cap (up to 1,000 words matching Firestore rules).
  responder = () => json({ writeResults: [{}] });
  const bigWords = Array.from(
    { length: 250 },
    (_, i) => `bee${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}`
  );
  const synced = okJson<{ synced: boolean; wordCount: number; willOverwriteExisting: boolean }>(
    await callTool(LINKED, 'meadowbee_create_custom_word_list', {
      title: 'Regional Prep List',
      words: bigWords,
    })
  );
  assert.equal(synced.synced, true);
  assert.equal(synced.willOverwriteExisting, false);
  assert.equal(synced.wordCount, 250);
  assert.equal(calls.length, 1);
});

// ── Write tool: manage_family_wish ──

test('manage_family_wish create_wish commits a new active wish with defaults applied', async () => {
  responder = () => json({});
  const out = okJson<{ ok: boolean; wishId: string; costPoints: number }>(
    await callTool(LINKED, 'meadowbee_manage_family_wish', {
      action: 'create_wish',
      title: '  Pick Friday Movie Night ',
      costPoints: 250,
    })
  );

  assert.equal(out.ok, true);
  assert.match(out.wishId, /^wish_[a-z0-9]+_[a-z0-9]{1,4}$/);
  const write = commitBody(calls[0]).writes[0];
  assert.equal(write.update.name, `${DOC_ROOT}/users/${PARENT}/customRewards/${out.wishId}`);
  assert.deepEqual(write.update.fields, {
    ownerId: { stringValue: PARENT },
    title: { stringValue: 'Pick Friday Movie Night' },
    description: { stringValue: '' },
    costPoints: { integerValue: '250' },
    iconKind: { stringValue: 'star' },
    active: { booleanValue: true },
  });
  assert.deepEqual(
    write.updateTransforms?.map((t) => t.fieldPath),
    ['createdAt', 'updatedAt']
  );
});

test('manage_family_wish create_wish requires a title and cost before writing', async () => {
  const noCost = await callTool(LINKED, 'meadowbee_manage_family_wish', { action: 'create_wish', title: 'Park day' });
  assert.equal(noCost.isError, true);
  assert.match(noCost.text, /requires both title and costPoints/);

  const noTitle = await callTool(LINKED, 'meadowbee_manage_family_wish', { action: 'create_wish', costPoints: 50 });
  assert.equal(noTitle.isError, true);

  const tooCheap = await callTool(LINKED, 'meadowbee_manage_family_wish', {
    action: 'create_wish',
    title: 'Sticker',
    costPoints: 5,
  });
  assert.equal(tooCheap.isError, true, 'schema enforces the 10 point minimum');
  assert.equal(calls.length, 0);
});

for (const [action, status] of [
  ['approve_claim', 'approved'],
  ['refund_claim', 'refunded'],
] as const) {
  test(`manage_family_wish ${action} patches only the claim status to "${status}"`, async () => {
    responder = () => json({});
    const out = okJson<{ ok: boolean; claimId: string; status: string }>(
      await callTool(LINKED, 'meadowbee_manage_family_wish', { action, claimId: 'claim_42' })
    );
    assert.deepEqual(out, { ok: true, action, claimId: 'claim_42', status });

    const write = commitBody(calls[0]).writes[0];
    assert.equal(write.update.name, `${DOC_ROOT}/users/${PARENT}/rewardClaims/claim_42`);
    assert.deepEqual(write.update.fields, { status: { stringValue: status } });
    assert.deepEqual(write.updateMask, { fieldPaths: ['status'] });
    assert.deepEqual(write.updateTransforms, [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }]);
  });
}

test('manage_family_wish claim actions need a safe claimId before writing', async () => {
  const missing = await callTool(LINKED, 'meadowbee_manage_family_wish', { action: 'refund_claim' });
  assert.equal(missing.isError, true);
  assert.match(missing.text, /refund_claim requires a claimId/);

  const unsafe = await callTool(LINKED, 'meadowbee_manage_family_wish', { action: 'approve_claim', claimId: 'a/b' });
  assert.equal(unsafe.isError, true);
  assert.match(unsafe.text, /Invalid claimId/);
  assert.equal(calls.length, 0);
});

// ── Write tool: award_bonus_points ──

test('award_bonus_points reads the child then writes both point totals under an update mask', async () => {
  const childPath = `users/${PARENT}/children/kid_1`;
  responder = (call) =>
    call.method === 'GET' ? json(fsDoc(childPath, { name: 'Ivy', points: 480, todayPoints: 20 })) : json({});

  const out = okJson<{ awarded: boolean; reason: string; newLifetimePoints: number; newTodayPoints: number }>(
    await callTool(LINKED, 'meadowbee_award_bonus_points', { childId: 'kid_1', bonusPoints: 25 })
  );

  assert.equal(calls.length, 2);
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[0].url, `${REST_BASE}/${childPath}`);
  assert.equal(out.awarded, true);
  assert.equal(out.newLifetimePoints, 505);
  assert.equal(out.newTodayPoints, 45);
  assert.equal(out.reason, 'Great spelling bee practice!');

  const write = commitBody(calls[1]).writes[0];
  assert.equal(write.update.name, `${DOC_ROOT}/${childPath}`);
  assert.deepEqual(write.update.fields, {
    points: { integerValue: '505' },
    todayPoints: { integerValue: '45' },
  });
  assert.deepEqual(write.updateMask, { fieldPaths: ['points', 'todayPoints'] });
  assert.deepEqual(write.updateTransforms, [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }]);
});

test('award_bonus_points treats a child with no points yet as zero', async () => {
  responder = (call) => (call.method === 'GET' ? json(fsDoc(`users/${PARENT}/children/kid_new`, {})) : json({}));
  const out = okJson<{ newLifetimePoints: number; newTodayPoints: number }>(
    await callTool(LINKED, 'meadowbee_award_bonus_points', { childId: 'kid_new', bonusPoints: 10, reason: 'First bee!' })
  );
  assert.equal(out.newLifetimePoints, 10);
  assert.equal(out.newTodayPoints, 10);
});

test('award_bonus_points enforces the 5-500 range and safe child ids before any request', async () => {
  for (const bonusPoints of [4, 501]) {
    const res = await callTool(LINKED, 'meadowbee_award_bonus_points', { childId: 'kid_1', bonusPoints });
    assert.equal(res.isError, true, `bonus ${bonusPoints}`);
  }
  const unsafe = await callTool(LINKED, 'meadowbee_award_bonus_points', { childId: 'kid 1', bonusPoints: 10 });
  assert.equal(unsafe.isError, true);
  assert.match(unsafe.text, /Invalid childId/);
  assert.equal(calls.length, 0);
});

test('award_bonus_points does not write when the child read fails and rolls back daily cap reservation', async () => {
  responder = () => new Response('{"error":{"status":"NOT_FOUND"}}', { status: 404 });
  const res = await callTool(LINKED, 'meadowbee_award_bonus_points', { childId: 'ghost', bonusPoints: 500 });
  assert.equal(res.isError, true);
  assert.match(res.text, /HTTP 404/);
  assert.equal(calls.length, 1, 'no commit after a failed read');

  // After a failed write, the 500-point daily budget must still be available (not stuck reserved).
  responder = (call) =>
    call.method === 'GET' ? json(fsDoc(`users/${PARENT}/children/ghost`, { points: 0, todayPoints: 0 })) : json({});
  const retry = okJson<{ awarded: boolean; dailyBonusAwardedToday: number }>(
    await callTool(LINKED, 'meadowbee_award_bonus_points', { childId: 'ghost', bonusPoints: 500 })
  );
  assert.equal(retry.awarded, true);
  assert.equal(retry.dailyBonusAwardedToday, 500);
});

test('award_bonus_points enforces per-child daily cap and idempotencyKey deduplication', async () => {
  let points = 100;
  let todayPoints = 0;
  responder = (call) => {
    if (call.method === 'GET') {
      return json(fsDoc(`users/${PARENT}/children/kid_1`, { name: 'Ivy', points, todayPoints }));
    }
    const body = commitBody(call);
    points = Number(body.writes[0].update.fields.points.integerValue);
    todayPoints = Number(body.writes[0].update.fields.todayPoints.integerValue);
    return json({});
  };

  // First award with an idempotencyKey succeeds.
  const first = okJson<{
    awarded: boolean;
    deduplicated: boolean;
    newLifetimePoints: number;
    dailyBonusAwardedToday: number;
    dailyBonusRemaining: number;
  }>(
    await callTool(LINKED, 'meadowbee_award_bonus_points', {
      childId: 'kid_1',
      bonusPoints: 300,
      idempotencyKey: 'quiz-2026-12-21-r1',
    })
  );
  assert.equal(first.awarded, true);
  assert.equal(first.deduplicated, false);
  assert.equal(first.newLifetimePoints, 400);
  assert.equal(first.dailyBonusAwardedToday, 300);
  assert.equal(first.dailyBonusRemaining, 200);
  assert.equal(calls.length, 2);

  // Replaying the exact same idempotencyKey returns cached result with zero Firestore calls.
  const replay = okJson<{ awarded: boolean; deduplicated: boolean; newLifetimePoints: number; note: string }>(
    await callTool(LINKED, 'meadowbee_award_bonus_points', {
      childId: 'kid_1',
      bonusPoints: 300,
      idempotencyKey: 'quiz-2026-12-21-r1',
    })
  );
  assert.equal(replay.awarded, false);
  assert.equal(replay.deduplicated, true);
  assert.equal(replay.newLifetimePoints, 400);
  assert.match(replay.note, /not credited a second time/i);
  assert.equal(calls.length, 2, 'duplicate idempotencyKey must not touch Firestore');

  // Second distinct award bringing total to 500 succeeds.
  const second = okJson<{ awarded: boolean; dailyBonusAwardedToday: number; dailyBonusRemaining: number }>(
    await callTool(LINKED, 'meadowbee_award_bonus_points', {
      childId: 'kid_1',
      bonusPoints: 200,
      idempotencyKey: 'quiz-2026-12-21-r2',
    })
  );
  assert.equal(second.awarded, true);
  assert.equal(second.dailyBonusAwardedToday, 500);
  assert.equal(second.dailyBonusRemaining, 0);
  assert.equal(calls.length, 4);

  // A third award exceeding the 500-point daily cap is blocked before any Firestore request.
  const blocked = await callTool(LINKED, 'meadowbee_award_bonus_points', {
    childId: 'kid_1',
    bonusPoints: 50,
    idempotencyKey: 'quiz-2026-12-21-r3',
  });
  assert.equal(blocked.isError, true);
  assert.match(blocked.text, /Daily MCP bonus cap of 500 points reached/i);
  assert.equal(calls.length, 4, 'capped award must not touch Firestore');

  // A different child still has their own independent 500-point daily budget.
  const otherChild = okJson<{ awarded: boolean; dailyBonusAwardedToday: number }>(
    await callTool(LINKED, 'meadowbee_award_bonus_points', { childId: 'kid_2', bonusPoints: 100 })
  );
  assert.equal(otherChild.awarded, true);
  assert.equal(otherChild.dailyBonusAwardedToday, 100);
});

// ── Firestore errors ──

test('a Firestore error surfaces the HTTP status and a truncated body as a tool error', async () => {
  responder = () => new Response('PERMISSION_DENIED '.repeat(40), { status: 403 });
  const res = await callTool(LINKED, 'meadowbee_create_custom_word_list', { title: 'Week 1', words: ['clover'] });
  assert.equal(res.isError, true);
  assert.match(res.text, /Firestore request failed \(HTTP 403\): PERMISSION_DENIED/);
  const bodyPart = res.text.split('(HTTP 403): ')[1] ?? '';
  assert.ok(bodyPart.length <= 240, 'error body is truncated to 240 characters');
});

// ── Token refresh flow ──

const REFRESH_AUTH: Partial<FamilyAuthContext> = {
  projectId: PROJECT,
  parentUid: PARENT,
  idToken: undefined,
  refreshToken: 'refresh-xyz',
  apiKey: 'api key/1',
};

test('a refresh token is exchanged once at Secure Token, even for parallel requests, and the new ID token is reused', async () => {
  responder = (call) => {
    if (call.url.startsWith('https://securetoken.googleapis.com/')) {
      return json({ id_token: 'fresh-id-token', refresh_token: 'refresh-xyz', expires_in: '3600' });
    }
    return json({ documents: [] });
  };

  // list_family_wishes makes two Firestore requests from one client instance.
  okJson(await callTool(REFRESH_AUTH, 'meadowbee_list_family_wishes'));

  const refreshCalls = calls.filter((c) => c.url.startsWith('https://securetoken.googleapis.com/'));
  assert.equal(refreshCalls.length, 1, 'parallel reads share one in-flight refresh');
  const refresh = refreshCalls[0];
  assert.equal(refresh.method, 'POST');
  assert.equal(refresh.url, 'https://securetoken.googleapis.com/v1/token?key=api%20key%2F1', 'API key is URL-encoded');
  assert.equal(refresh.headers['content-type'], 'application/x-www-form-urlencoded');
  const form = new URLSearchParams(refresh.body);
  assert.equal(form.get('grant_type'), 'refresh_token');
  assert.equal(form.get('refresh_token'), 'refresh-xyz');

  const firestoreCalls = calls.filter((c) => c.url.startsWith('https://firestore.googleapis.com/'));
  assert.equal(firestoreCalls.length, 2);
  assert.ok(firestoreCalls.every((c) => c.headers.authorization === 'Bearer fresh-id-token'));
});

test('award_bonus_points refreshes once and uses the fresh token for both the read and the write', async () => {
  responder = (call) => {
    if (call.url.startsWith('https://securetoken.googleapis.com/')) return json({ id_token: 'fresh-id-token' });
    if (call.method === 'GET') return json(fsDoc(`users/${PARENT}/children/kid_1`, { points: 1 }));
    return json({});
  };
  okJson(await callTool(REFRESH_AUTH, 'meadowbee_award_bonus_points', { childId: 'kid_1', bonusPoints: 5 }));

  assert.deepEqual(
    calls.map((c) => `${c.method} ${new URL(c.url).host}`),
    ['POST securetoken.googleapis.com', 'GET firestore.googleapis.com', 'POST firestore.googleapis.com']
  );
  assert.equal(calls[1].headers.authorization, 'Bearer fresh-id-token');
  assert.equal(calls[2].headers.authorization, 'Bearer fresh-id-token');
});

test('an ID token, when present, is used directly without calling Secure Token', async () => {
  responder = () => json({ documents: [] });
  okJson(await callTool({ ...REFRESH_AUTH, idToken: 'given-id-token' }, 'meadowbee_get_family_summary'));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].headers.authorization, 'Bearer given-id-token');
});

test('a failed token refresh stops before any Firestore request', async () => {
  responder = () => new Response('{"error":{"message":"TOKEN_EXPIRED"}}', { status: 400 });
  const res = await callTool(REFRESH_AUTH, 'meadowbee_award_bonus_points', { childId: 'kid_1', bonusPoints: 10 });
  assert.equal(res.isError, true);
  assert.match(res.text, /Could not refresh MeadowBee Firebase token \(HTTP 400\)/);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].url.startsWith('https://securetoken.googleapis.com/'));
});

test('a refresh response without id_token is reported and nothing is written', async () => {
  responder = () => json({ access_token: 'wrong-shape' });
  const res = await callTool(REFRESH_AUTH, 'meadowbee_create_custom_word_list', { title: 'Week 1', words: ['clover'] });
  assert.equal(res.isError, true);
  assert.match(res.text, /returned no id_token/);
  assert.equal(calls.length, 1);
});

// ── Env resolution ──

test('resolveFamilyAuthFromEnv derives the parent UID from the ID token when none is set', () => {
  const payload = Buffer.from(JSON.stringify({ user_id: 'parent_from_jwt' })).toString('base64url');
  process.env.MEADOWBEE_FIREBASE_ID_TOKEN = `hdr.${payload}.sig`;
  process.env.FIREBASE_PROJECT_ID = PROJECT;
  const auth = resolveFamilyAuthFromEnv();
  assert.equal(auth.parentUid, 'parent_from_jwt');
  assert.equal(auth.projectId, PROJECT);
  assert.equal(auth.databaseId, '(default)');
});

// ── Expired ID token: refresh and retry once on HTTP 401 ──

const isRefresh = (c: RecordedCall) => c.url.startsWith('https://securetoken.googleapis.com/');

test('an expired ID token is refreshed and the request retried once on HTTP 401', async () => {
  responder = (call) => {
    if (isRefresh(call)) return json({ id_token: 'fresh' });
    return call.headers.authorization === 'Bearer stale' ? new Response('', { status: 401 }) : json({ documents: [] });
  };
  const res = await callTool({ ...REFRESH_AUTH, idToken: 'stale' }, 'meadowbee_get_family_summary');
  okJson(res);
  assert.deepEqual(
    calls.map((c) => (isRefresh(c) ? 'refresh' : c.headers.authorization)),
    ['Bearer stale', 'refresh', 'Bearer fresh']
  );
});

test('two parallel requests that both hit 401 share one refresh', async () => {
  responder = (call) => {
    if (isRefresh(call)) return json({ id_token: 'fresh' });
    return call.headers.authorization === 'Bearer stale' ? new Response('', { status: 401 }) : json({ documents: [] });
  };
  okJson(await callTool({ ...REFRESH_AUTH, idToken: 'stale' }, 'meadowbee_list_family_wishes'));
  assert.equal(calls.filter(isRefresh).length, 1);
  assert.equal(calls.filter((c) => c.headers.authorization === 'Bearer fresh').length, 2);
});

test('a write retried after 401 is sent with the same body', async () => {
  responder = (call) => {
    if (isRefresh(call)) return json({ id_token: 'fresh' });
    return call.headers.authorization === 'Bearer stale' ? new Response('', { status: 401 }) : json({});
  };
  okJson(
    await callTool({ ...REFRESH_AUTH, idToken: 'stale' }, 'meadowbee_manage_family_wish', {
      action: 'refund_claim',
      claimId: 'claim_7',
    })
  );
  const commits = calls.filter((c) => c.url === COMMIT_URL);
  assert.equal(commits.length, 2);
  assert.equal(commits[0].body, commits[1].body);
});

test('a 401 with no refresh token is reported without a retry', async () => {
  responder = () => new Response('UNAUTHENTICATED', { status: 401 });
  const res = await callTool(LINKED, 'meadowbee_get_family_summary');
  assert.equal(res.isError, true);
  assert.match(res.text, /HTTP 401/);
  assert.equal(calls.length, 1);
});

test('a second 401 after refreshing is reported and not retried again', async () => {
  responder = (call) => (isRefresh(call) ? json({ id_token: 'fresh' }) : new Response('', { status: 401 }));
  const res = await callTool({ ...REFRESH_AUTH, idToken: 'stale' }, 'meadowbee_get_family_summary');
  assert.equal(res.isError, true);
  assert.match(res.text, /HTTP 401/);
  assert.equal(calls.length, 3);
});

// ── Claim updates only touch existing claims ──

test('approving or refunding a claim only updates a claim that already exists', async () => {
  responder = () => json({});
  okJson(await callTool(LINKED, 'meadowbee_manage_family_wish', { action: 'approve_claim', claimId: 'claim_42' }));
  const write = commitBody(calls[0]).writes[0] as { currentDocument?: { exists?: boolean } };
  assert.deepEqual(write.currentDocument, { exists: true });
});

test('an unknown claimId surfaces Firestore NOT_FOUND as a tool error', async () => {
  responder = () => new Response('{"error":{"code":404,"status":"NOT_FOUND"}}', { status: 404 });
  const res = await callTool(LINKED, 'meadowbee_manage_family_wish', { action: 'refund_claim', claimId: 'nope' });
  assert.equal(res.isError, true);
  assert.match(res.text, /HTTP 404.*NOT_FOUND/);
});
