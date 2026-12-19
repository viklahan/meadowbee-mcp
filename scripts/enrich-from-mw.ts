/**
 * Fills official-list clues from the Merriam-Webster API.
 *
 *   npx tsx scripts/enrich-from-mw.ts [--limit 900] [--tier one_bee] [--offline]
 *
 * - Keys come from .env: MERRIAM_ELEMENTARY_KEY (sd2, Grades 3–5, primary: the speller is in
 *   Grade 4, V 2026-12-17) and MERRIAM_SCHOOL_KEY (sd4, Grades 9–11, fallback for words the
 *   Elementary Dictionary lacks). Until a word's Elementary lookup has happened, its School
 *   answer is used and later runs upgrade it. Each key has its own daily quota
 *   (1,000/day, non-commercial); --limit caps requests per key per run.
 * - Every successful response is cached raw in data/private/mw-cache/<ref>/<word>.json,
 *   so re-runs resume and never re-spend quota. Error/quota text is never cached.
 * - data/private/mw-<year>.json is rebuilt from the cache at the end (or alone with
 *   --offline). Words not fetched yet are simply absent; no-match words are 'blocked'.
 * - Everything stays in gitignored data/private/: MW content is not committed.
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { buildOfficialEntries, type OfficialListFile } from '../src/data/officialList';
import { extractFromMw, type MwCluesFile, type MwRef, type MwResult } from '../src/data/mwClues';
import type { BeeTier } from '../src/types';

const PRIVATE = path.resolve(import.meta.dirname, '..', 'data', 'private');
const CACHE = path.join(PRIVATE, 'mw-cache');

interface CacheRecord {
  word: string;
  ref: MwRef;
  fetchedAt: string;
  body: unknown;
}

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const OFFLINE = args.includes('--offline');
const LIMIT = Number(flag('limit') ?? 900);
const TIER = flag('tier') as BeeTier | undefined;

const KEYS: Record<MwRef, string | undefined> = {
  sd4: process.env.MERRIAM_SCHOOL_KEY,
  sd2: process.env.MERRIAM_ELEMENTARY_KEY,
};
const used: Record<MwRef, number> = { sd4: 0, sd2: 0 };
const exhausted: Record<MwRef, string | null> = { sd4: null, sd2: null };

const cachePath = (ref: MwRef, word: string) =>
  path.join(CACHE, ref, `${encodeURIComponent(word.toLowerCase())}.json`);

function readCache(ref: MwRef, word: string): CacheRecord | null {
  const p = cachePath(ref, word);
  return fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, 'utf8')) as CacheRecord) : null;
}

/** Cached record, or a fresh fetch (cached on success). null = not available this run. */
async function lookup(ref: MwRef, word: string): Promise<CacheRecord | null> {
  const hit = readCache(ref, word);
  if (hit || OFFLINE) return hit;
  const key = KEYS[ref];
  if (!key || exhausted[ref] || used[ref] >= LIMIT) return null;

  used[ref]++;
  const url = `https://www.dictionaryapi.com/api/v3/references/${ref}/json/${encodeURIComponent(word)}?key=${key}`;
  let text: string;
  try {
    const res = await fetch(url);
    text = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch (e) {
    exhausted[ref] = `request failed: ${(e as Error).message}`;
    return null;
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    // MW answers key/quota problems with plain text ("Invalid API key...", limits).
    exhausted[ref] = text.slice(0, 120).replace(/\s+/g, ' ');
    return null;
  }
  const rec: CacheRecord = { word, ref, fetchedAt: new Date().toISOString(), body };
  fs.mkdirSync(path.dirname(cachePath(ref, word)), { recursive: true });
  fs.writeFileSync(cachePath(ref, word), JSON.stringify(rec));
  await new Promise((r) => setTimeout(r, 100)); // be polite
  return rec;
}

/** Elementary first (kid-level wording); School when Elementary has no usable entry. */
async function resolve(word: string): Promise<MwResult | null> {
  const asked: MwRef[] = [];
  let suggestions: string[] = [];
  let offensiveOnly = true;
  let relatedHeadword = '';
  let lastAt = '';
  for (const ref of ['sd2', 'sd4'] as MwRef[]) {
    const rec = await lookup(ref, word);
    if (!rec) {
      if (ref === 'sd2') continue; // Elementary not asked yet: use School meanwhile, upgrade later
      return null; // can't decide yet: School wasn't reachable
    }
    const r = extractFromMw(word, rec.body, ref, rec.fetchedAt);
    if ('status' in r) return r;
    asked.push(ref);
    lastAt = rec.fetchedAt;
    if (!suggestions.length) suggestions = r.suggestions;
    offensiveOnly &&= r.offensiveOnly;
    relatedHeadword ||= r.relatedHeadword ?? '';
  }
  return {
    status: 'blocked',
    refs: asked,
    fetchedAt: lastAt,
    reason: offensiveOnly ? 'offensive-only' : relatedHeadword ? 'derived-form-only' : 'no-match',
    ...(relatedHeadword ? { relatedHeadword } : {}),
    suggestions: suggestions.slice(0, 5),
  };
}

async function main() {
  const listFile = fs.readdirSync(PRIVATE).filter((f) => /^woc-\d{4}\.json$/.test(f)).sort().pop();
  if (!listFile) throw new Error('No data/private/woc-<year>.json — load the official list first.');
  const year = listFile.match(/\d{4}/)![0];
  const list = JSON.parse(fs.readFileSync(path.join(PRIVATE, listFile), 'utf8')) as OfficialListFile;
  const entries = buildOfficialEntries(list).filter((e) => !TIER || e.tier === TIER);

  if (!OFFLINE && !KEYS.sd4) throw new Error('MERRIAM_SCHOOL_KEY missing from .env');

  const words: MwCluesFile['words'] = {};
  const processed = new Set(entries.map((e) => e.id));
  let filled = 0, blocked = 0, pending = 0, stems = 0;
  for (const [i, e] of entries.entries()) {
    const r = await resolve(e.word);
    if (!r) { pending++; continue; }
    words[e.id] = r;
    if (r.status === 'filled') { filled++; if (r.matchType === 'stem') stems++; } else blocked++;
    if ((i + 1) % 100 === 0) console.log(`  ${i + 1}/${entries.length} …`);
  }

  // Merge with any existing output so a --tier run doesn't drop other tiers.
  const outPath = path.join(PRIVATE, `mw-${year}.json`);
  const prev: MwCluesFile | null = fs.existsSync(outPath) ? JSON.parse(fs.readFileSync(outPath, 'utf8')) : null;
  const out: MwCluesFile = {
    source: 'Merriam-Webster Dictionary API (School sd4, Elementary sd2 fallback)',
    generatedAt: new Date().toISOString(),
    // Keep other tiers' results; for words processed this run, this run's answer wins —
    // and a word that can't be decided now (e.g. a newer rule needs a lookup) is dropped
    // rather than left showing stale clues.
    words: {
      ...Object.fromEntries(Object.entries(prev?.words ?? {}).filter(([id]) => !processed.has(id))),
      ...words,
    },
  };
  fs.writeFileSync(outPath, JSON.stringify(out, null, 1));

  console.log(`\n${entries.length} words${TIER ? ` (${TIER})` : ''}: ${filled} filled (${stems} via stem), ${blocked} blocked/needs-source, ${pending} not fetched yet`);
  console.log(`requests this run: School ${used.sd4}, Elementary ${used.sd2} (limit ${LIMIT} each)`);
  for (const ref of ['sd4', 'sd2'] as MwRef[]) if (exhausted[ref]) console.log(`stopped ${ref}: ${exhausted[ref]}`);
  console.log(`wrote ${path.relative(process.cwd(), outPath)} (${Object.keys(out.words).length} words total)`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
