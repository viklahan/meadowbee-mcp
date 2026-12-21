/**
 * Red word drill tests: spaced-repetition scheduling (pure) and the MCP tool over a mocked
 * Firestore fetch, including the no-spoiler and no-made-up-clues rules.
 */
import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createMeadowBeeMcpServer } from './server.js';
import { buildRedDrill, redDrillBox, scheduleRedWord } from './core/redDrill.js';
import { findCuratedWord, spellingKey } from './core/spelling.js';
import type { FamilyAuthContext, WordProgressSummary } from './types.js';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-12-19T12:00:00Z');
const ago = (days: number, from = NOW) => new Date(from.getTime() - days * DAY).toISOString();

function wp(word: string, extra: Partial<WordProgressSummary> = {}): WordProgressSummary {
  return {
    wordId: word,
    word,
    tier: 'one_bee',
    attempts: 4,
    correctCount: 1,
    streak: 0,
    status: 'practicing',
    needsRevision: true,
    ...extra,
  };
}

// ── Scheduling ──

test('box follows the correct streak and caps at 3', () => {
  assert.deepEqual([-1, 0, 1, 2, 3, 9].map(redDrillBox), [0, 0, 1, 2, 3, 3]);
});

test('each box comes back after 0, 1, 3, and 7 days', () => {
  const cases: Array<[streak: number, intervalDays: number]> = [
    [0, 0],
    [1, 1],
    [2, 3],
    [3, 7],
  ];
  for (const [streak, interval] of cases) {
    const justBefore = scheduleRedWord(wp('clover', { streak, lastUpdated: ago(interval - 0.01) }), NOW);
    const onTime = scheduleRedWord(wp('clover', { streak, lastUpdated: ago(interval) }), NOW);
    assert.equal(onTime.intervalDays, interval);
    assert.equal(onTime.isDue, true, `streak ${streak} due after ${interval}d`);
    if (interval > 0) assert.equal(justBefore.isDue, false, `streak ${streak} not due before ${interval}d`);
  }
});

test('a word with no update time on record is due now', () => {
  const s = scheduleRedWord(wp('clover', { streak: 3 }), NOW);
  assert.equal(s.isDue, true);
  assert.equal(s.dueAt, undefined);
});

test('drill takes only Red words, hardest first, then fills from upcoming only when asked', () => {
  const progress = [
    wp('mastered', { needsRevision: false, lastOutcome: 'correct', status: 'mastered' }),
    wp('easier', { streak: 1, correctCount: 3, lastUpdated: ago(2) }), // box 1, due
    wp('hardest', { streak: 0, correctCount: 0, lastUpdated: ago(0.1) }), // box 0, due
    wp('hard', { streak: 0, correctCount: 2, lastUpdated: ago(0.1) }), // box 0, due, better accuracy
    wp('later', { streak: 2, lastUpdated: ago(1) }), // box 2, due in 2 days
    wp('wrongOnly', { needsRevision: false, lastOutcome: 'wrong', streak: 3, lastUpdated: ago(1) }), // box 3, due in 6 days
  ];

  const plan = buildRedDrill(progress, { count: 5, now: NOW });
  assert.equal(plan.redWordCount, 5);
  assert.equal(plan.dueCount, 3);
  assert.deepEqual(
    plan.items.map((i) => i.targetWord),
    ['hardest', 'hard', 'easier']
  );
  assert.ok(plan.items.every((i) => !i.earlyReview));
  assert.deepEqual(
    plan.comingUp.map((c) => c.word),
    ['later', 'wrongOnly']
  );
  assert.equal(plan.nextDueAt, new Date(Date.parse(ago(1)) + 3 * DAY).toISOString());

  const filled = buildRedDrill(progress, { count: 4, includeNotDue: true, now: NOW });
  assert.deepEqual(
    filled.items.map((i) => [i.targetWord, i.earlyReview]),
    [
      ['hardest', false],
      ['hard', false],
      ['easier', false],
      ['later', true],
    ]
  );
});

test('drill skips excluded words and duplicate progress entries', () => {
  const plan = buildRedDrill([wp('Clover'), wp('clover'), wp('meadow')], {
    count: 5,
    excludeWords: ['MEADOW'],
    now: NOW,
  });
  assert.equal(plan.redWordCount, 2);
  assert.deepEqual(
    plan.items.map((i) => i.targetWord),
    ['Clover']
  );
});

test('curated words get masked clues; family-added words get none instead of made-up ones', () => {
  const plan = buildRedDrill([wp('clover'), wp('zorblex')], { count: 5, now: NOW });
  const clover = plan.items.find((i) => i.targetWord === 'clover');
  const custom = plan.items.find((i) => i.targetWord === 'zorblex');
  assert.ok(clover && custom);

  const curated = findCuratedWord('clover');
  assert.ok(curated);
  assert.equal(clover.clueSource, 'curated');
  assert.equal(clover.definition, curated.definition);
  assert.equal(clover.origin, curated.origin);
  for (const text of [clover.maskedSentence, clover.maskedWordHistory]) {
    assert.ok(text);
    assert.equal(spellingKey(text).includes('clover'), false, `spoiled: ${text}`);
  }

  assert.equal(custom.clueSource, 'none');
  for (const key of ['definition', 'origin', 'pronunciation', 'maskedSentence', 'maskedWordHistory', 'partOfSpeech']) {
    assert.equal(key in custom, false, `${key} must not be invented`);
  }
});

// ── MCP tool over mocked Firestore ──

const PROJECT = 'meadow-test';
const PARENT = 'parent_1';
const DOC_ROOT = `projects/${PROJECT}/databases/(default)/documents`;
const LINKED: Partial<FamilyAuthContext> = { projectId: PROJECT, parentUid: PARENT, idToken: 'tok', databaseId: '(default)' };
const realFetch = globalThis.fetch;
let urls: string[] = [];
let documents: unknown[] = [];

beforeEach(() => {
  urls = [];
  documents = [];
  globalThis.fetch = (async (input: string | URL | Request) => {
    urls.push(String(input));
    return new Response(JSON.stringify({ documents }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = realFetch;
});

function fsDoc(id: string, fields: Record<string, string | number | boolean>, updateTime?: string) {
  const enc = (v: string | number | boolean) =>
    typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v } : { integerValue: String(v) };
  return {
    name: `${DOC_ROOT}/users/${PARENT}/children/kid_1/wordProgress/${id}`,
    fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, enc(v)])),
    ...(updateTime ? { updateTime } : {}),
  };
}

async function callDrill(args: Record<string, unknown>) {
  const server = createMeadowBeeMcpServer({ auth: LINKED, publicOnly: false });
  const client = new Client({ name: 'red-drill-test', version: '1.0.0' });
  const [ct, st] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(st), client.connect(ct)]);
  try {
    const res = await client.callTool({ name: 'meadowbee_start_red_word_drill', arguments: args });
    const text = (res.content as Array<{ text: string }>)[0].text;
    assert.equal(Boolean(res.isError), false, text);
    return { text, json: JSON.parse(text) as Record<string, unknown> & { items: Array<Record<string, unknown>> } };
  } finally {
    await client.close();
    await server.close();
  }
}

test('red word drill tool reads progress once, schedules by Firestore updateTime, hides curated spellings behind quizId, and grades cleanly', async () => {
  const now = Date.now();
  documents = [
    fsDoc('w1', { word: 'clover', needsRevision: true, streak: 0, attempts: 3, correctCount: 0, lastWrongAnswer: 'clovr' }, new Date(now - DAY).toISOString()),
    fsDoc('w2', { word: 'meadow', lastOutcome: 'wrong', streak: 2, attempts: 5, correctCount: 3 }, new Date(now - DAY).toISOString()),
    fsDoc('w3', { word: 'lantern', status: 'mastered', streak: 5, attempts: 5, correctCount: 5 }),
  ];

  const server = createMeadowBeeMcpServer({ auth: LINKED, publicOnly: false });
  const client = new Client({ name: 'red-drill-test', version: '1.0.0' });
  const [ct, st] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(st), client.connect(ct)]);

  try {
    const res = await client.callTool({ name: 'meadowbee_start_red_word_drill', arguments: { childId: 'kid_1' } });
    const text = (res.content as Array<{ text: string }>)[0].text;
    assert.equal(Boolean(res.isError), false, text);
    const json = JSON.parse(text) as Record<string, unknown> & {
      quizId: string;
      practiceMode: string;
      progressSyncNote: string;
      items: Array<Record<string, unknown>>;
    };

    assert.deepEqual(urls, [`https://firestore.googleapis.com/v1/${DOC_ROOT}/users/${PARENT}/children/kid_1/wordProgress?pageSize=200`]);
    assert.equal(json.redWordCount, 2);
    assert.equal(json.dueCount, 1);
    assert.equal(json.practiceMode, 'read_only_mcp_practice');
    assert.match(json.progressSyncNote, /read-only practice/i);
    assert.match(json.quizId, /^qzd_/);
    assert.equal(json.items.length, 1);

    // By default (hideAnswers=true), curated items omit target spelling & lastWrongAnswer completely.
    const item = json.items[0];
    assert.equal('targetWord' in item, false);
    assert.equal('answer_do_not_reveal_until_graded' in item, false);
    assert.equal('lastWrongAnswer_do_not_reveal' in item, false);
    assert.equal(item.letterCount, 6);
    assert.match(String(json.note), /Only 1 Red word is ready/);
    assert.equal((json.comingUp as Array<{ word: string }>)[0].word, 'meadow');

    for (const field of ['maskedSentence', 'maskedWordHistory', 'definition']) {
      assert.equal(spellingKey(String(item[field])).includes('clover'), false, `${field} spoils the word`);
    }
    assert.ok(text.includes('do not make up'));

    // Grading by quizId + roundNumber resolves "clover" server-side and reveals it only after grading.
    const gradedRes = await client.callTool({
      name: 'meadowbee_check_spelling',
      arguments: { quizId: json.quizId, roundNumber: 1, attempt: 'clover' },
    });
    const graded = JSON.parse((gradedRes.content as Array<{ text: string }>)[0].text) as {
      correct: boolean;
      targetWord: string;
    };
    assert.equal(graded.correct, true);
    assert.equal(graded.targetWord, 'clover');

    // With hideAnswers=false, answer_do_not_reveal_until_graded and lastWrongAnswer_do_not_reveal are included.
    const open = await callDrill({ childId: 'kid_1', hideAnswers: false });
    assert.equal(open.json.items[0].answer_do_not_reveal_until_graded, 'clover');
    assert.equal(open.json.items[0].lastWrongAnswer_do_not_reveal, 'clovr');
  } finally {
    await client.close();
    await server.close();
  }
});

test('red word drill keeps answer_do_not_reveal_until_graded for custom family words with clueSource="none"', async () => {
  const now = Date.now();
  documents = [
    fsDoc('w1', { word: 'zorblex', needsRevision: true, streak: 0, attempts: 2, correctCount: 0 }, new Date(now - DAY).toISOString()),
  ];

  const { json } = await callDrill({ childId: 'kid_1' });
  assert.equal(json.items.length, 1);
  assert.equal(json.items[0].clueSource, 'none');
  assert.equal(json.items[0].spokenPromptOnly, true);
  assert.equal(json.items[0].answer_do_not_reveal_until_graded, 'zorblex');
});

test('red word drill tool explains when nothing is due and when there are no Red words', async () => {
  documents = [fsDoc('w1', { word: 'meadow', needsRevision: true, streak: 3 }, new Date().toISOString())];
  const notDue = await callDrill({ childId: 'kid_1' });
  assert.equal(notDue.json.count, 0);
  assert.match(String(notDue.json.note), /No Red words are due yet/);

  documents = [];
  const none = await callDrill({ childId: 'kid_1' });
  assert.match(String(none.json.note), /No Red words right now/);
});

test('red word drill tool rejects a path-traversal childId before any request', async () => {
  const server = createMeadowBeeMcpServer({ auth: LINKED, publicOnly: false });
  const client = new Client({ name: 'red-drill-test', version: '1.0.0' });
  const [ct, st] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(st), client.connect(ct)]);
  try {
    const res = await client.callTool({ name: 'meadowbee_start_red_word_drill', arguments: { childId: '../x' } });
    assert.equal(res.isError, true);
    assert.equal(urls.length, 0);
  } finally {
    await client.close();
    await server.close();
  }
});
