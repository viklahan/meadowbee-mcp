/**
 * Uploads the official list (and, optionally, the allow-list) to Firestore.
 *
 *   npm run words:upload -- --dry-run          # counts and sizes only, writes nothing
 *   npm run words:upload                       # upload data/private/woc-<year>.json + mw-<year>.json
 *   npm run words:upload -- --allow-list       # also set access/officialList from
 *                                              #   data/private/allow-list.txt (one email per line)
 *   npm run words:upload -- --allow-list-only  # only the allow-list
 *
 * Auth: the Firebase CLI login of the project owner (`npx firebase-tools login`), picked with
 * --account (default: FIREBASE_ADMIN_ACCOUNT from .env). Owner credentials go through IAM, so
 * these writes bypass firestore.rules; no client can write these paths.
 *
 * Never prints word content or email addresses. Everything read stays in gitignored data/private/.
 */
import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { applyMwClues, buildOfficialEntries, OFFICIAL_LIST_YEAR, type OfficialListFile } from '../src/data/officialList';
import { chunkEntries } from '../src/data/officialListChunks';
import type { MwCluesFile } from '../src/data/mwClues';

const PROJECT = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '..', '.firebaserc'), 'utf8')).projects
  .default as string;
const PRIVATE = path.resolve(import.meta.dirname, '..', 'data', 'private');
const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const option = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const DRY = flag('--dry-run');
const ALLOW_ONLY = flag('--allow-list-only');
const WITH_ALLOW = ALLOW_ONLY || flag('--allow-list');
const ACCOUNT = option('--account') ?? process.env.FIREBASE_ADMIN_ACCOUNT;
const YEAR = option('--year') ?? OFFICIAL_LIST_YEAR;

// ── firebase-tools (installed or in the npx cache) provides the signed-in owner's tokens ──
function firebaseToolsLib(): string {
  const req = createRequire(import.meta.url);
  try {
    return path.dirname(req.resolve('firebase-tools/lib/auth.js'));
  } catch {
    /* fall through to the npx cache */
  }
  const npx = path.join(process.env.LOCALAPPDATA ?? path.join(os.homedir(), '.npm'), 'npm-cache', '_npx');
  const alt = path.join(os.homedir(), '.npm', '_npx');
  for (const root of [npx, alt]) {
    if (!fs.existsSync(root)) continue;
    for (const d of fs.readdirSync(root)) {
      const lib = path.join(root, d, 'node_modules', 'firebase-tools', 'lib');
      if (fs.existsSync(path.join(lib, 'auth.js'))) return lib;
    }
  }
  throw new Error('firebase-tools not found. Run `npx firebase-tools login` once, then retry.');
}

async function firestoreClient() {
  const lib = firebaseToolsLib();
  const req = createRequire(import.meta.url);
  const authLib = req(path.join(lib, 'auth.js'));
  const { requireAuth } = req(path.join(lib, 'requireAuth.js'));
  const { Client } = req(path.join(lib, 'apiv2.js'));
  const accounts = authLib.getAllAccounts() as { user: { email: string }; tokens: unknown }[];
  const acct = ACCOUNT ? accounts.find((a) => a.user?.email === ACCOUNT) : accounts[0];
  if (!acct) throw new Error(`No firebase-tools login${ACCOUNT ? ' for that --account' : ''}. Run \`npx firebase-tools login\`.`);
  await requireAuth({ user: acct.user, tokens: acct.tokens, project: PROJECT });
  return new Client({ urlPrefix: 'https://firestore.googleapis.com', apiVersion: 'v1', auth: true });
}

// ── Firestore REST value encoding ──
type FsValue = Record<string, unknown>;
function encode(v: unknown): FsValue {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(encode) } };
  if (typeof v === 'object') return { mapValue: { fields: encodeFields(v as Record<string, unknown>) } };
  throw new Error(`Can't encode ${typeof v}`);
}
function encodeFields(o: Record<string, unknown>): Record<string, FsValue> {
  const out: Record<string, FsValue> = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined) out[k] = encode(v);
  return out;
}

const DOCS = `projects/${PROJECT}/databases/(default)/documents`;

function buildEntries() {
  const wocPath = path.join(PRIVATE, `woc-${YEAR}.json`);
  if (!fs.existsSync(wocPath)) throw new Error(`Missing data/private/woc-${YEAR}.json`);
  const file = JSON.parse(fs.readFileSync(wocPath, 'utf8')) as OfficialListFile;
  let entries = buildOfficialEntries(file);
  const mwPath = path.join(PRIVATE, `mw-${YEAR}.json`);
  const mw = fs.existsSync(mwPath) ? (JSON.parse(fs.readFileSync(mwPath, 'utf8')) as MwCluesFile) : null;
  if (mw) entries = applyMwClues(entries, mw);
  const filled = entries.filter((e) => e.clueSource?.status === 'filled').length;
  return { entries, filled, hasMw: Boolean(mw) };
}

function readAllowList(): string[] {
  const p = path.join(PRIVATE, 'allow-list.txt');
  if (!fs.existsSync(p)) throw new Error('Missing data/private/allow-list.txt (one email per line).');
  const emails = fs
    .readFileSync(p, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim().toLowerCase())
    .filter((l) => l && !l.startsWith('#'));
  const bad = emails.filter((e) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e));
  if (bad.length) throw new Error(`${bad.length} line(s) in allow-list.txt aren't email addresses.`);
  return [...new Set(emails)];
}

async function main() {
  console.log(`Project ${PROJECT}, year ${YEAR}${DRY ? ' (dry run: nothing is written)' : ''}`);
  const writes: unknown[] = [];
  let staleFrom = -1;

  if (!ALLOW_ONLY) {
    const { entries, filled, hasMw } = buildEntries();
    const chunks = chunkEntries(entries);
    const version = crypto.createHash('sha256').update(JSON.stringify(entries)).digest('hex').slice(0, 16);
    console.log(`Entries: ${entries.length} (MW clues filled: ${hasMw ? filled : 'no mw file'})`);
    chunks.forEach((c, i) =>
      console.log(`  chunk ${i}: ${c.length} entries, ${(Buffer.byteLength(JSON.stringify(c)) / 1024).toFixed(0)} KB`)
    );
    console.log(`Version ${version}`);
    chunks.forEach((c, index) =>
      writes.push({ update: { name: `${DOCS}/officialLists/${YEAR}/chunks/${index}`, fields: encodeFields({ index, entries: c }) } })
    );
    writes.push({
      update: {
        name: `${DOCS}/officialLists/${YEAR}`,
        fields: encodeFields({ year: YEAR, version, entryCount: entries.length, chunkCount: chunks.length }),
      },
      updateTransforms: [{ fieldPath: 'uploadedAt', setToServerValue: 'REQUEST_TIME' }],
    });
    staleFrom = chunks.length;
  }

  if (WITH_ALLOW) {
    const emails = readAllowList();
    console.log(`Allow-list: ${emails.length} address(es)`);
    writes.push({ update: { name: `${DOCS}/access/officialList`, fields: encodeFields({ emails }) } });
  }

  if (DRY) return;
  const client = await firestoreClient();

  // Delete chunks left over from a bigger previous upload, in the same atomic commit.
  if (staleFrom >= 0) {
    for (let i = staleFrom; i < 1000; i++) {
      try {
        await client.get(`/${DOCS}/officialLists/${YEAR}/chunks/${i}`);
        writes.push({ delete: `${DOCS}/officialLists/${YEAR}/chunks/${i}` });
      } catch {
        break;
      }
    }
  }

  const res = await client.post(`/${DOCS}:commit`, { writes });
  const n = (res.body as { writeResults?: unknown[] }).writeResults?.length ?? 0;
  console.log(`Committed ${n} write(s) in one atomic commit.`);
}

main().catch((e) => {
  console.error('Upload failed:', e instanceof Error ? e.message : e);
  process.exit(1);
});
