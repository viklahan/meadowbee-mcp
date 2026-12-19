/**
 * Reproducible zero-dependency screenshot capture script for MeadowBee GitHub docs & Website Tour.
 * Uses Chrome DevTools Protocol (CDP) directly against chrome-headless-shell with sanitized demo
 * speller profiles ("Clover" & "Sunny") — never uses real family accounts or private word lists.
 *
 * Usage:
 *   node scripts/capture-screenshots.mjs [baseUrl]
 *   Default baseUrl: http://127.0.0.1:3000
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = process.argv[2] || 'http://127.0.0.1:3000';
const OUT_DIR = path.resolve(process.cwd(), 'public/tour');
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
].filter(Boolean);

const CHROME_BIN = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!CHROME_BIN) {
  console.error('Could not find a Chromium/Chrome binary. Set CHROME_PATH and retry.');
  process.exit(1);
}

fs.mkdirSync(OUT_DIR, { recursive: true });

const todayKey = new Date().toISOString().slice(0, 10);

/** Sanitized demo family state (no real emails, no private lists). */
const DEMO_FAMILY_SNAPSHOT = {
  settings: {
    displayName: 'Meadow Family',
    email: '',
    parentPin: '1234',
    soundEnabled: true,
    activeChildId: 'child_clover_demo',
  },
  children: [
    {
      id: 'child_clover_demo',
      name: 'Clover',
      age: 8,
      avatarId: 'clover',
      activeTier: 'two_bee',
      dailyGoal: 10,
      points: 540,
      spentPoints: 120,
      todayPoints: 95,
      bestCombo: 7,
      streakDays: 6,
      lastPracticeDate: todayKey,
      unlockedBadgeIds: [
        'first_sprout',
        'one_bee_explorer',
        'voice_whisperer',
        'points_250',
        'streak_3',
        'boss_clover_valley',
      ],
      focusWordIds: [],
      dailyCompletedWordIds: ['cur_two_1', 'cur_two_2', 'cur_two_3', 'cur_two_4', 'cur_two_5', 'cur_two_6'],
      dailyCompletedDate: todayKey,
      stageStars: {
        stage_1: 3,
        stage_2: 3,
        stage_3: 2,
        stage_4: 3,
        stage_5: 2,
      },
      ownedGiftIds: [
        'costume_sun_crown',
        'garden_sunflower_arch',
        'slime_honey_butter',
        'kpop_honey_lightstick',
      ],
      equippedCostumeId: 'costume_sun_crown',
      equippedGardenIds: ['garden_sunflower_arch', 'slime_honey_butter', 'kpop_honey_lightstick'],
      kidPin: '',
    },
    {
      id: 'child_sunny_demo',
      name: 'Sunny',
      age: 10,
      avatarId: 'sunny',
      activeTier: 'three_bee',
      dailyGoal: 10,
      points: 1120,
      spentPoints: 200,
      todayPoints: 140,
      bestCombo: 9,
      streakDays: 11,
      lastPracticeDate: todayKey,
      unlockedBadgeIds: ['first_sprout', 'points_250', 'points_1000', 'streak_3', 'streak_7'],
      focusWordIds: [],
      dailyCompletedWordIds: [],
      dailyCompletedDate: todayKey,
      stageStars: {
        stage_1: 3,
        stage_2: 3,
        stage_3: 3,
        stage_4: 3,
        stage_5: 3,
        stage_6: 2,
      },
      ownedGiftIds: ['costume_sun_crown'],
      equippedCostumeId: 'costume_sun_crown',
      equippedGardenIds: [],
      kidPin: '',
    },
  ],
  progressByChild: {
    child_clover_demo: {
      two_bee_01: {
        wordId: 'two_bee_01',
        word: 'blossom',
        tier: 'two_bee',
        attempts: 2,
        correctCount: 2,
        incorrectCount: 0,
        status: 'mastered',
        lastPracticedMs: Date.now() - 3600_000,
        lastMode: 'voice_bee',
        lastOutcome: 'correct',
      },
      two_bee_02: {
        wordId: 'two_bee_02',
        word: 'meadow',
        tier: 'two_bee',
        attempts: 3,
        correctCount: 3,
        incorrectCount: 0,
        status: 'mastered',
        lastPracticedMs: Date.now() - 2400_000,
        lastMode: 'scramble',
        lastOutcome: 'correct',
      },
      two_bee_03: {
        wordId: 'two_bee_03',
        word: 'cinnamon',
        tier: 'two_bee',
        attempts: 2,
        correctCount: 1,
        incorrectCount: 1,
        status: 'needs_review',
        lastPracticedMs: Date.now() - 1800_000,
        lastMode: 'voice_bee',
        lastOutcome: 'wrong',
        lastAttempt: 'cinamon',
      },
      two_bee_04: {
        wordId: 'two_bee_04',
        word: 'labyrinth',
        tier: 'two_bee',
        attempts: 1,
        correctCount: 0,
        incorrectCount: 1,
        status: 'needs_review',
        lastPracticedMs: Date.now() - 1200_000,
        lastMode: 'voice_bee',
        lastOutcome: 'wrong',
        lastAttempt: 'labirinth',
      },
    },
  },
  sessionsByChild: {
    child_clover_demo: [
      {
        id: 'sess_demo_1',
        childId: 'child_clover_demo',
        mode: 'voice_bee',
        tier: 'two_bee',
        wordsPracticed: 10,
        correctCount: 9,
        pointsEarned: 185,
        durationSec: 210,
        createdAtMs: Date.now() - 3600_000,
      },
    ],
  },
  customRewards: [
    {
      id: 'reward_movie',
      title: 'Friday Family Movie Night',
      description: 'Pick the movie and popcorn seasoning for Friday night!',
      costPoints: 300,
      iconKind: 'movie',
      active: true,
    },
    {
      id: 'reward_park',
      title: 'Sunny Park Picnic & Treats',
      description: 'Afternoon picnic with fruit smoothies at the park.',
      costPoints: 450,
      iconKind: 'park',
      active: true,
    },
    {
      id: 'reward_craft',
      title: 'New Watercolor Sketchbook',
      description: 'Pick out a fresh art pad for meadow drawings.',
      costPoints: 600,
      iconKind: 'craft',
      active: true,
    },
  ],
  rewardClaims: [],
  customWordLists: [],
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    });
  }

  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evalJs(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || 'JS eval error');
    }
    return res.result?.value;
  }

  async setViewport(width, height, deviceScaleFactor = 2, mobile = false) {
    await this.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor,
      mobile,
    });
  }

  async navigate(url) {
    await this.send('Page.navigate', { url });
    await sleep(1600);
    // Wait for fonts & images to settle
    await this.evalJs(`(async () => {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      const imgs = Array.from(document.querySelectorAll('img'));
      await Promise.race([
        Promise.all(imgs.map(i => i.complete ? Promise.resolve() : new Promise(r => { i.onload = r; i.onerror = r; }))),
        new Promise(r => setTimeout(r, 2500))
      ]);
      return true;
    })()`);
    await sleep(400);
  }

  async screenshot(filename) {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    const target = path.join(OUT_DIR, filename);
    fs.writeFileSync(target, Buffer.from(data, 'base64'));
    console.log(`Captured ${filename}`);
  }

  close() {
    this.ws.close();
  }
}

async function waitForDevTools(port, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (res.ok) {
        const list = await res.json();
        const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page) return page.webSocketDebuggerUrl;
      }
    } catch {
      // Wait for browser startup
    }
    await sleep(250);
  }
  throw new Error('Timed out waiting for headless Chromium CDP');
}

async function run() {
  const port = 9333;
  const userDataDir = '/tmp/meadowbee-cdp-profile';
  fs.rmSync(userDataDir, { recursive: true, force: true });

  const proc = spawn(
    CHROME_BIN,
    [
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${userDataDir}`,
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--window-size=1440,900',
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  let client;
  try {
    const wsUrl = await waitForDevTools(port);
    client = new CDPClient(wsUrl);
    await client.send('Page.enable');
    await client.send('Runtime.enable');

    // 1. Desktop Landing Page — Day Meadow (with bees landed on a word)
    await client.setViewport(1440, 900, 2, false);
    await client.navigate(BASE_URL);
    await client.evalJs(`localStorage.setItem('meadowbee_theme_v1', 'day');`);
    await client.navigate(BASE_URL);
    await client.evalJs(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.trim() === 'Land');
      if (btn) btn.click();
    })()`);
    await sleep(1600);
    await client.screenshot('01-landing-day.png');

    // 2. Desktop Landing Page — Starlit Night Meadow
    await client.evalJs(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.trim() === 'Night');
      if (btn) btn.click();
    })()`);
    await sleep(600);
    await client.evalJs(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.trim() === 'Land');
      if (btn) btn.click();
    })()`);
    await sleep(1500);
    await client.screenshot('02-landing-night.png');

    // Seed clean demo family state & switch back to Day theme for signed-in app tour
    const serialized = JSON.stringify(DEMO_FAMILY_SNAPSHOT);
    await client.evalJs(`(() => {
      localStorage.setItem('meadowbee_theme_v1', 'day');
      localStorage.setItem('meadowbee_family_v1', ${JSON.stringify(serialized)});
    })()`);

    const demoUrl = `${BASE_URL}/?demo_screenshot=1`;

    // 3. Desktop Daily Meadow
    await client.navigate(demoUrl);
    await sleep(800);
    await client.screenshot('03-daily-meadow.png');

    // 4. Desktop Voice Spelling Bee
    await client.evalJs(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => /Voice Spelling Bee/i.test(b.textContent || ''));
      if (btn) btn.click();
    })()`);
    await sleep(900);
    await client.screenshot('04-voice-bee.png');

    // 5. Desktop Letter Scramble (switch from game header or go back & click)
    await client.navigate(demoUrl);
    await client.evalJs(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => /Letter Scramble/i.test(b.textContent || ''));
      if (btn) btn.click();
    })()`);
    await sleep(900);
    await client.screenshot('05-letter-scramble.png');

    // 6. Desktop 12-Stage Meadow Map
    await client.navigate(demoUrl);
    await client.evalJs(`(() => {
      const btn = Array.from(document.querySelectorAll('header nav button')).find(b => /Meadow Map/i.test(b.textContent || ''));
      if (btn) btn.click();
    })()`);
    await sleep(900);
    await client.screenshot('06-meadow-map.png');

    // 7. Desktop Rewards Vault & Zinnia's Garden
    await client.evalJs(`(() => {
      const btn = Array.from(document.querySelectorAll('header nav button')).find(b => /Rewards/i.test(b.textContent || ''));
      if (btn) btn.click();
    })()`);
    await sleep(900);
    await client.screenshot('07-rewards-vault.png');

    // 8. Desktop Sticker Pack Giveaway Studio (scroll smoothly so die-cut character cards shine!)
    await client.evalJs(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => /Sticker Giveaway/i.test(b.textContent || ''));
      if (btn) btn.click();
    })()`);
    await sleep(1100);
    await client.evalJs(`window.scrollTo(0, 260);`);
    await sleep(500);
    await client.screenshot('08-sticker-giveaway.png');

    // 9. Mobile Portrait PWA — Daily Meadow (390x844)
    await client.setViewport(390, 844, 2, true);
    await client.navigate(demoUrl);
    await sleep(800);
    await client.screenshot('09-mobile-daily.png');

    // 10. Mobile Portrait PWA — Voice Spelling Bee (390x844)
    await client.evalJs(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => /Voice Spelling Bee/i.test(b.textContent || ''));
      if (btn) btn.click();
    })()`);
    await sleep(900);
    await client.screenshot('10-mobile-voice-bee.png');

    console.log('All 10 MeadowBee screenshots captured cleanly in public/tour/');
  } finally {
    client?.close();
    proc.kill('SIGTERM');
    await sleep(300);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // Ignore transient lock while Chromium exits
    }
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
