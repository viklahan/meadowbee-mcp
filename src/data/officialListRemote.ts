import type { User } from 'firebase/auth';
import { doc, getDocFromServer } from 'firebase/firestore';
import type { WordEntry } from '../types';
import { auth, db } from '../firebase';
import { OFFICIAL_LIST_YEAR } from './officialList';
import {
  assembleChunks,
  hasGoogleProvider,
  isCacheFresh,
  isPermissionDenied,
  type OfficialListMeta,
} from './officialListChunks';
import { installOfficialList, setOfficialListStatus } from './wordBank';

/**
 * Downloads the official 4,075-word list ONCE per device into IndexedDB and serves it
 * cache-first on every subsequent launch with zero Firestore reads.
 *
 * Firestore layout (written by scripts/upload-official-list.ts, read-guarded by
 * firestore.rules → canReadOfficialList):
 *   officialLists/{year}              { year, version, entryCount, chunkCount, uploadedAt }
 *   officialLists/{year}/chunks/{n}   { index, entries: WordEntry[] }
 *
 * Lifecycle:
 *   1. Read IndexedDB cache for this account FIRST.
 *      - If a valid copy for the current year exists → install immediately (0ms wait!).
 *      - If checked within the last 7 days and not force-refreshed → stop (0 Firestore reads).
 *      - Otherwise run a quiet background metadata check without resetting the loaded list.
 *   2. If no local copy exists yet (first visit on a phone/browser):
 *      - Fetch metadata + chunks (with automatic ID-token refresh retry on mobile wake-up
 *        and per-chunk single retry on flaky cellular connections).
 *      - Save to IndexedDB with checkedAtMs so future opens never need to download again.
 *   3. Only delete a cached copy if permission-denied persists AFTER a fresh token refresh.
 *      Transient network errors NEVER wipe an already-saved offline copy.
 */
interface CachedList {
  uid: string;
  year: string;
  version: string;
  entries: WordEntry[];
  checkedAtMs?: number;
}

export interface LoadOfficialListOptions {
  /** Force a fresh check against Firestore even if the local IndexedDB cache is fresh. */
  forceRefresh?: boolean;
}

// ── Tiny IndexedDB wrapper (the list is ~1–2 MB; localStorage's ~5 MB cap is too tight) ──
const DB_NAME = 'meadowbee-official-list';
const STORE = 'lists';

function openCache(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'uid' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null); // private mode etc.: just run without a cache
  });
}

async function withStore<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const dbh = await openCache();
  if (!dbh) return null;
  return new Promise((resolve) => {
    const tx = dbh.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => resolve(null);
    tx.oncomplete = () => dbh.close();
  });
}

const readCache = (uid: string) => withStore<CachedList>('readonly', (s) => s.get(uid));
const writeCache = (list: CachedList) => withStore('readwrite', (s) => s.put(list));
const deleteCache = (uid: string) => withStore('readwrite', (s) => s.delete(uid));

/** Wipes every cached list on this device (e.g. a parent removing the app's data). */
export async function clearAllCachedOfficialLists(): Promise<void> {
  await withStore('readwrite', (s) => s.clear());
}

function asMeta(data: Record<string, unknown> | undefined): OfficialListMeta | null {
  if (!data) return null;
  const { year, version, entryCount, chunkCount } = data;
  if (typeof version !== 'string' || typeof entryCount !== 'number' || typeof chunkCount !== 'number') return null;
  return { year: String(year ?? OFFICIAL_LIST_YEAR), version, entryCount, chunkCount };
}

function hasValidCachedEntries(cached: CachedList | null): cached is CachedList {
  return Boolean(
    cached &&
      cached.year === OFFICIAL_LIST_YEAR &&
      Array.isArray(cached.entries) &&
      cached.entries.length > 0
  );
}

/**
 * Fetches metadata from Firestore; if a mobile PWA woke up with a stale ID token on a
 * Google-authenticated account, refreshes the token once and retries automatically.
 */
async function fetchMetaWithTokenRetry(user: User): Promise<OfficialListMeta | null> {
  const ref = doc(db, 'officialLists', OFFICIAL_LIST_YEAR);
  try {
    const snap = await getDocFromServer(ref);
    return asMeta(snap.data());
  } catch (err) {
    const providerIds = user.providerData?.map((p) => p.providerId) ?? [];
    if (isPermissionDenied(err) && hasGoogleProvider(providerIds)) {
      try {
        await user.getIdToken(true);
        const retrySnap = await getDocFromServer(ref);
        return asMeta(retrySnap.data());
      } catch (retryErr) {
        throw retryErr;
      }
    }
    throw err;
  }
}

/** Fetches a single chunk with one gentle retry for flaky mobile cellular links. */
async function fetchChunkWithRetry(index: number) {
  const ref = doc(db, 'officialLists', OFFICIAL_LIST_YEAR, 'chunks', String(index));
  try {
    return await getDocFromServer(ref);
  } catch (err) {
    if (isPermissionDenied(err)) throw err;
    await new Promise((r) => setTimeout(r, 350));
    return await getDocFromServer(ref);
  }
}

// ── Loader ──

let loadGen = 0;

/** Called when the signed-in account changes. A newer call makes older loads drop their result. */
export async function loadOfficialListFor(
  user: User | null,
  emailVerified: boolean,
  options: LoadOfficialListOptions = {}
): Promise<void> {
  const gen = ++loadGen;
  if (!user || !emailVerified) {
    installOfficialList(null, 'idle');
    return;
  }
  const uid = user.uid;
  const isCurrent = () => gen === loadGen && auth.currentUser?.uid === uid;
  const forceRefresh = Boolean(options.forceRefresh);
  const providerIds = user.providerData?.map((p) => p.providerId) ?? [];
  const isGoogleAccount = hasGoogleProvider(providerIds);

  // 1. TRUE CACHE-FIRST: inspect IndexedDB before touching the network.
  const cached = await readCache(uid);
  if (!isCurrent()) return;

  const hasValidCache = hasValidCachedEntries(cached);
  if (hasValidCache && isGoogleAccount) {
    // Hydrate all 4,075 words synchronously right away — zero startup wait!
    installOfficialList({ year: cached.year, entries: cached.entries });

    // If verified within the last 7 days and not explicitly force-refreshed, do ZERO Firestore reads.
    if (!forceRefresh && isCacheFresh(cached.checkedAtMs)) {
      return;
    }
  } else if (!hasValidCache) {
    setOfficialListStatus('loading');
  }

  // If offline and we already hydrated from cache, nothing else to do.
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    if (!hasValidCache) {
      installOfficialList(null, 'offline');
    }
    return;
  }

  // 2. Fetch metadata (either first-time download, 7-day quiet refresh, or user-triggered reload).
  try {
    const meta = await fetchMetaWithTokenRetry(user);
    if (!isCurrent()) return;
    if (!meta) {
      if (!hasValidCache) {
        installOfficialList(null, 'offline');
      }
      return;
    }

    // Version matches what we already have on this device — just bump checkedAtMs and skip chunks!
    if (hasValidCache && cached.version === meta.version && cached.entries.length === meta.entryCount) {
      await writeCache({ ...cached, checkedAtMs: Date.now() });
      return;
    }

    // Download chunks (with per-chunk mobile retry).
    const snaps = await Promise.all(
      Array.from({ length: meta.chunkCount }, (_, i) => fetchChunkWithRetry(i))
    );
    if (!isCurrent()) return;
    const entries = assembleChunks(
      meta,
      snaps.map((s) => s.data() as { index: number; entries: WordEntry[] } | undefined)
    );
    if (!entries) throw new Error('Official list download was incomplete.');

    installOfficialList({ year: meta.year, entries });
    await writeCache({
      uid,
      year: meta.year,
      version: meta.version,
      entries,
      checkedAtMs: Date.now(),
    });
  } catch (error) {
    if (!isCurrent()) return;
    if (isPermissionDenied(error)) {
      // Only wipe cached list after token refresh also returned permission-denied.
      await deleteCache(uid);
      if (!isCurrent()) return;
      installOfficialList(null, 'not-listed');
      return;
    }
    console.warn('Official list: could not reach the server; keeping device copy if present.', error);
    if (hasValidCache && isGoogleAccount) {
      // Keep the already-installed 4,075 words untouched!
      return;
    }
    installOfficialList(null, 'offline');
  }
}

/** Re-triggers loading the official list for the currently signed-in account. */
export async function retryOfficialListLoad(forceRefresh = true): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  await loadOfficialListFor(current, Boolean(current.emailVerified), { forceRefresh });
}
