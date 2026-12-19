/**
 * Confirms the official list is still locked: reads with no sign-in must be refused.
 *   npm run check:rules
 * Run after any rules change or AI Studio push (which could overwrite firestore.rules).
 * Exits 1 if anything is readable.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'firebase-applet-config.json'), 'utf8'));
const db = cfg.firestoreDatabaseId || '(default)';
const base = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/${db}/documents`;
const paths = ['officialLists/2027', 'officialLists/2027/chunks/0', 'officialLists/2027/chunks', 'access/officialList'];

let open = 0;
for (const p of paths) {
  const res = await fetch(`${base}/${p}?key=${cfg.apiKey}`);
  const ok = res.status === 403;
  if (!ok) open++;
  console.log(`${ok ? 'locked ' : 'OPEN!! '} ${res.status}  ${p}`);
}
console.log(open ? `${open} path(s) readable without sign-in. Redeploy firestore.rules.` : 'All locked.');
process.exit(open ? 1 : 0);
