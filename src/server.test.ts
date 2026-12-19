import test from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import {
  buildMemoryTrick,
  buildStudySheetMarkdown,
  checkSpellingAttempt,
  computeSpellingDiff,
  getWordsByTier,
  maskSpellingLeak,
  pickWordOfTheDay,
  selectQuizWords,
  spellingKey,
} from './core/spelling.js';
import { extractUidFromJwt } from './core/firestoreClient.js';
import { CURATED_WORDS } from './data/curatedWords.js';
import { createMeadowBeeMcpServer } from './server.js';
import { createMeadowBeeHttpApp } from './httpServer.js';

test('spellingKey folds accents, punctuation, and casing cleanly', () => {
  assert.equal(spellingKey('Clover'), 'clover');
  assert.equal(spellingKey('café'), 'cafe');
  assert.equal(spellingKey('wild-flower!'), 'wildflower');
});

test('maskSpellingLeak hides target word and inflections so AI never spoils spellings', () => {
  assert.equal(
    maskSpellingLeak('Zinnia landed softly on a patch of white clover.', 'clover'),
    'Zinnia landed softly on a patch of white ______.'
  );
  assert.equal(
    maskSpellingLeak('Two bright lanterns glowed near the lantern post.', 'lantern'),
    'Two bright ______ glowed near the ______ post.'
  );
});

test('checkSpellingAttempt grades accurately and produces a letter diff and Memory Trick', () => {
  const ok = checkSpellingAttempt('clover', 'CLOVER');
  assert.equal(ok.correct, true);
  assert.equal(ok.visualComparison, 'C L O V E R');

  const miss = checkSpellingAttempt('ribbon', 'ribon');
  assert.equal(miss.correct, false);
  assert.ok(miss.diff.some((c) => c.kind === 'missing' && c.expected === 'b'));
  assert.match(miss.memoryTrick, /BB/i);
  assert.ok(computeSpellingDiff('ribon', 'ribbon').length >= 6);
  assert.ok(buildMemoryTrick('phantom').includes('PH'));
});

test('pickWordOfTheDay is deterministic per date and buildStudySheetMarkdown masks quiz sentences', () => {
  const a = pickWordOfTheDay('2026-12-18');
  const b = pickWordOfTheDay('2026-12-18');
  assert.equal(a.word.word, b.word.word);

  const quizWords = selectQuizWords({ tier: 'one_bee', count: 3, seed: 'test-seed' });
  assert.equal(quizWords.length, 3);

  const sheet = buildStudySheetMarkdown({
    title: 'Week 5',
    words: ['clover', 'meadow'],
    mode: 'quiz',
    spellerName: 'Clover',
  });
  assert.match(sheet, /Clover/);
  assert.match(sheet, /______/);
});

test('extractUidFromJwt decodes user_id cleanly and rejects malformed tokens', () => {
  const payload = Buffer.from(JSON.stringify({ user_id: 'parent_123' })).toString('base64url');
  assert.equal(extractUidFromJwt(`hdr.${payload}.sig`), 'parent_123');
  assert.equal(extractUidFromJwt('not-a-jwt'), null);
});

test('MCP server exposes all 13 annotated tools, 3 prompts, and 3 resources over protocol transport', async () => {
  const server = createMeadowBeeMcpServer({
    projectId: undefined,
    parentUid: undefined,
    idToken: undefined,
  });
  const client = new Client({ name: 'meadowbee-test-client', version: '1.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

  try {
    const toolsRes = await client.listTools();
    assert.equal(toolsRes.tools.length, 13, 'Should expose exactly 13 curated tools');

    // Every single tool must carry Anthropic-required title & readOnlyHint/destructiveHint annotations.
    for (const tool of toolsRes.tools) {
      assert.ok(tool.title || tool.annotations?.title, `Tool ${tool.name} missing title`);
      assert.equal(typeof tool.annotations?.readOnlyHint, 'boolean', `Tool ${tool.name} missing readOnlyHint`);
      assert.equal(typeof tool.annotations?.destructiveHint, 'boolean', `Tool ${tool.name} missing destructiveHint`);
    }

    // Verify prompts & resources
    const promptsRes = await client.listPrompts();
    assert.equal(promptsRes.prompts.length, 3);

    const resourcesRes = await client.listResources();
    assert.equal(resourcesRes.resources.length, 3);

    // Call Word of the Day in quizMode -> word must be masked in sentence
    const wotd = await client.callTool({
      name: 'meadowbee_get_word_of_the_day',
      arguments: { date: '2026-12-18', quizMode: true },
    });
    const wotdText = (wotd.content as Array<{ text: string }>)[0].text;
    const wotdJson = JSON.parse(wotdText) as { word: string; sentence: string };
    assert.ok(wotdJson.word.length > 0);
    assert.match(wotdJson.sentence, /______/);

    // Call Free 12-Sticker Pack
    const stickers = await client.callTool({
      name: 'meadowbee_get_sticker_pack',
      arguments: { category: 'all' },
    });
    const stickersJson = JSON.parse((stickers.content as Array<{ text: string }>)[0].text) as {
      count: number;
      giveawayUrl: string;
    };
    assert.equal(stickersJson.count, 12);
    assert.match(stickersJson.giveawayUrl, /stickers=free/);

    // Unlinked family tool returns graceful guidance rather than crashing
    const unlinked = await client.callTool({
      name: 'meadowbee_get_family_summary',
      arguments: {},
    });
    const unlinkedText = (unlinked.content as Array<{ text: string }>)[0].text;
    assert.match(unlinkedText, /not linked/i);
  } finally {
    await client.close();
    await server.close();
  }
});

test('Streamable HTTP server serves /health, RFC 9728 OAuth metadata, and POST /mcp initialize', async () => {
  const app = createMeadowBeeHttpApp({
    publicBaseUrl: 'https://mcp.meadowbee.example.com',
    allowedOrigins: ['https://claude.ai'],
  });
  const listener = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const { port } = listener.address() as AddressInfo;
    const base = `http://127.0.0.1:${port}`;

    const health = await fetch(`${base}/health`);
    assert.equal(health.status, 200);
    const healthJson = (await health.json()) as { ok: boolean; transport: string };
    assert.equal(healthJson.ok, true);
    assert.equal(healthJson.transport, 'streamable-http');

    const oauth = await fetch(`${base}/.well-known/oauth-protected-resource`);
    assert.equal(oauth.status, 200);
    const oauthJson = (await oauth.json()) as { resource: string; bearer_methods_supported: string[] };
    assert.equal(oauthJson.resource, 'https://mcp.meadowbee.example.com/mcp');
    assert.deepEqual(oauthJson.bearer_methods_supported, ['header']);

    // Verify strict CORS: allowed origin gets reflected; disallowed origin gets no wildcard
    const corsAllowed = await fetch(`${base}/health`, { headers: { Origin: 'https://claude.ai' } });
    assert.equal(corsAllowed.headers.get('access-control-allow-origin'), 'https://claude.ai');
    const corsBlocked = await fetch(`${base}/health`, { headers: { Origin: 'https://evil.example' } });
    assert.equal(corsBlocked.headers.get('access-control-allow-origin'), null);

    // Real MCP Streamable HTTP JSON-RPC initialize handshake
    const initRes = await fetch(`${base}/mcp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-03-26',
          capabilities: {},
          clientInfo: { name: 'http-test', version: '1.0.0' },
        },
      }),
    });
    assert.equal(initRes.status, 200);
    const bodyText = await initRes.text();
    assert.match(bodyText, /meadowbee-mcp/);
  } finally {
    await new Promise<void>((resolve) => listener.close(() => resolve()));
  }
});

test('publicOnly mode (claude.ai Directory) exposes strictly 6 read-only public tools and 2 public prompts', async () => {
  const server = createMeadowBeeMcpServer({ publicOnly: true });
  const client = new Client({ name: 'claude-public-test', version: '1.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

  try {
    const toolsRes = await client.listTools();
    assert.equal(toolsRes.tools.length, 6, 'publicOnly mode must expose strictly 6 public tools');

    for (const tool of toolsRes.tools) {
      assert.equal(tool.annotations?.readOnlyHint, true, `${tool.name} must be readOnlyHint: true`);
      assert.equal(tool.annotations?.destructiveHint, false, `${tool.name} must be destructiveHint: false`);
      assert.doesNotMatch(tool.name, /family|kid_progress|custom_word_list|bonus_points/);
    }

    const promptsRes = await client.listPrompts();
    assert.equal(promptsRes.prompts.length, 2, 'publicOnly mode must expose 2 public prompts');
    assert.ok(!promptsRes.prompts.some((p) => p.name === 'weekly_parent_report'));

    const resourcesRes = await client.listResources();
    assert.equal(resourcesRes.resources.length, 3);
  } finally {
    await client.close();
    await server.close();
  }
});

test('Public HTTP mode serves /privacy HTML (naming Anthropic), /icon.png PNG, and enforces per-IP rate limiting', async () => {
  const app = createMeadowBeeHttpApp({
    publicBaseUrl: 'https://meadowbee-mcp-test.run.app',
    publicOnly: true,
    rateLimitMax: 2,
    rateLimitWindowMs: 60_000,
  });
  const listener = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const { port } = listener.address() as AddressInfo;
    const base = `http://127.0.0.1:${port}`;

    // 1. /health reports public-only 6-tool non-commercial mode
    const healthRes = await fetch(`${base}/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as {
      mode: string;
      toolCount: number;
      nonCommercial: boolean;
      privacyUrl: string;
      iconUrl: string;
    };
    assert.equal(health.mode, 'public-only');
    assert.equal(health.toolCount, 6);
    assert.equal(health.nonCommercial, true);
    assert.equal(health.privacyUrl, 'https://meadowbee-mcp-test.run.app/privacy');
    assert.equal(health.iconUrl, 'https://meadowbee-mcp-test.run.app/icon.png');

    // 2. /privacy renders HTML naming Anthropic and non-commercial zero-retention policy
    const privacyRes = await fetch(`${base}/privacy`);
    assert.equal(privacyRes.status, 200);
    assert.match(privacyRes.headers.get('content-type') ?? '', /text\/html/i);
    const privacyHtml = await privacyRes.text();
    assert.match(privacyHtml, /Anthropic/i);
    assert.match(privacyHtml, /non-commercial/i);
    // Directory review rejects policies missing retention, third-party sharing, or contact info.
    assert.match(privacyHtml, /Hosting &amp; Third Parties/i);
    assert.match(privacyHtml, /30 days/i);
    assert.match(privacyHtml, /github\.com\/viklahan\/meadowbee-mcp\/issues/i);

    // 3. /icon.png serves a valid PNG binary
    const iconRes = await fetch(`${base}/icon.png`);
    assert.equal(iconRes.status, 200);
    assert.equal(iconRes.headers.get('content-type'), 'image/png');
    const iconBytes = new Uint8Array(await iconRes.arrayBuffer());
    assert.ok(iconBytes.length > 1000, 'Icon PNG should be non-empty');
    assert.equal(iconBytes[0], 0x89);
    assert.equal(iconBytes[1], 0x50);
    assert.equal(iconBytes[2], 0x4e);
    assert.equal(iconBytes[3], 0x47);

    // 4. Rate limiter allows 2 POST /mcp requests and rejects the 3rd with 429 + Retry-After
    const initPayload = JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-03-26',
        capabilities: {},
        clientInfo: { name: 'rate-limit-test', version: '1.0.0' },
      },
    });
    const reqInit = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: initPayload,
    };

    const r1 = await fetch(`${base}/mcp`, reqInit);
    assert.equal(r1.status, 200);
    const r2 = await fetch(`${base}/mcp`, reqInit);
    assert.equal(r2.status, 200);
    const r3 = await fetch(`${base}/mcp`, reqInit);
    assert.equal(r3.status, 429);
    assert.ok(Number(r3.headers.get('retry-after')) >= 1);
  } finally {
    await new Promise<void>((resolve) => listener.close(() => resolve()));
  }
});


test('selectQuizWords skips excludeWords (case/accent-insensitive) so a quiz never overlaps a study sheet', () => {
  const exclude = ['Clover', 'LANTERN', 'meadow', 'orchard'];
  const all = selectQuizWords({ tier: 'one_bee', count: 20, seed: 'overlap', excludeWords: exclude });
  const picked = new Set(all.map((w) => spellingKey(w.word)));
  for (const w of exclude) assert.equal(picked.has(spellingKey(w)), false, `${w} should be excluded`);
  assert.equal(all.length, 20);

  // When exclusions leave fewer words than requested, return only what's left — never pad with excluded words.
  const tier = getWordsByTier('one_bee').map((w) => w.word);
  const keep = tier.slice(0, 2);
  const leftovers = selectQuizWords({ tier: 'one_bee', count: 5, excludeWords: tier.slice(2) });
  assert.deepEqual(leftovers.map((w) => w.word).sort(), [...keep].sort());
});

test('buildStudySheetMarkdown flags words outside the curated bank instead of silently returning thin rows', () => {
  const sheet = buildStudySheetMarkdown({ title: 'Week 7', words: ['clover', 'rhythm'], mode: 'study' });
  assert.match(sheet, /not in MeadowBee’s word bank/i);
  assert.match(sheet, /rhythm/);
  // Curated rows keep full detail.
  assert.match(sheet, /clo·ver/);
  // A fully curated sheet carries no warning.
  const clean = buildStudySheetMarkdown({ title: 'Week 7', words: ['clover', 'meadow'], mode: 'study' });
  assert.doesNotMatch(clean, /not in MeadowBee’s word bank/i);
  // `---` must follow a blank line, or Markdown turns the line above it into a heading.
  for (const s of [sheet, clean]) {
    const lines = s.split('\n');
    const hr = lines.indexOf('---');
    assert.equal(lines[hr - 1], '', 'blank line required before the --- divider');
  }
});

test('meadowbee_start_spelling_quiz accepts excludeWords and reports when the pool runs short', async () => {
  const server = createMeadowBeeMcpServer({ publicOnly: true });
  const [clientT, serverT] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test', version: '1.0.0' });
  await Promise.all([server.connect(serverT), client.connect(clientT)]);

  const res = await client.callTool({
    name: 'meadowbee_start_spelling_quiz',
    arguments: { tier: 'one_bee', count: 3, seed: 'abc', excludeWords: ['clover', 'lantern', 'meadow', 'orchard', 'rhythm'] },
  });
  const body = JSON.parse((res.content as Array<{ text: string }>)[0].text);
  assert.equal(body.count, 3);
  for (const item of body.items) {
    assert.ok(!['clover', 'lantern', 'meadow', 'orchard'].includes(item.targetWord));
  }
  assert.equal(body.shortfall, undefined);

  // Ask for more words than remain after excluding: server returns what it has and says so.
  // Exclude every one_bee word except 15, so the pool is smaller than the 20 requested.
  const tierAll = getWordsByTier('one_bee').map((w) => w.word);
  const short = JSON.parse(
    ((await client.callTool({
      name: 'meadowbee_start_spelling_quiz',
      arguments: { tier: 'one_bee', count: 20, excludeWords: tierAll.slice(15) },
    })).content as Array<{ text: string }>)[0].text,
  );
  assert.ok(short.count < 20);
  assert.match(short.shortfall, /only 15 one_bee words available after exclusions \(asked for 20\)/i);
  await client.close();
});

test('curated word bank is clean: unique words, matching syllables, and no spoilers in any clue', () => {
  const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const seen = new Set<string>();
  for (const w of CURATED_WORDS) {
    const key = spellingKey(w.word);
    assert.ok(!seen.has(key), `duplicate word: ${w.word}`);
    seen.add(key);
    for (const field of ['partOfSpeech', 'syllables', 'pronunciation', 'origin', 'wordHistory', 'definition', 'sentence'] as const) {
      assert.ok(w[field]?.trim(), `${w.word} is missing ${field}`);
    }
    assert.equal(spellingKey(w.syllables), key, `${w.word} syllables "${w.syllables}" do not spell the word`);
    // The definition is never masked, so it must not contain the word at all.
    assert.ok(!plain(w.definition).includes(key), `${w.word} definition spoils the word`);
    // The sentence must use the word, and masking must hide every copy of it.
    const maskedSentence = maskSpellingLeak(w.sentence, w.word);
    assert.notEqual(maskedSentence, w.sentence, `${w.word} sentence does not use the word`);
    assert.ok(!plain(maskedSentence).includes(key), `${w.word} masked sentence still spoils the word`);
    assert.ok(!plain(maskSpellingLeak(w.wordHistory, w.word)).includes(key), `${w.word} masked word history still spoils the word`);
  }
  for (const tier of ['one_bee', 'two_bee', 'three_bee'] as const) {
    assert.ok(getWordsByTier(tier).length >= 70, `${tier} should have at least 70 words`);
  }
});

test('buildMemoryTrick only calls GN silent where it is (gnome, sign), not magnet/magnolia/magnanimous', () => {
  for (const w of ['magnet', 'magnolia', 'magnanimous', 'signal']) {
    assert.doesNotMatch(buildMemoryTrick(w), /silent consonant/i, w);
  }
  for (const w of ['gnome', 'sign', 'design']) {
    assert.match(buildMemoryTrick(w), /silent consonant/i, w);
  }
});
