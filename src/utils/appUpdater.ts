import { APP_BUILD_NUMBER } from '../buildVersion';

export interface LiveVersionManifest {
  buildNumber: number;
  stamp: string;
  builtAt: string;
  shortSha: string;
}

export interface UpgradeGuardRecord {
  targetBuild: number;
  attemptedAtMs: number;
}

export type ManualUpdateCheckResult =
  | { status: 'updating'; runningBuild: number; liveBuild: number }
  | { status: 'up-to-date'; runningBuild: number; liveBuild: number }
  | { status: 'offline'; runningBuild: number };

export const UPGRADE_GUARD_STORAGE_KEY = 'meadowbee_boot_upgrade_guard_v1';
export const UPGRADE_GUARD_COOLDOWN_MS = 60_000;
export const PREBOOT_FETCH_TIMEOUT_MS = 2_000;
export const UPGRADE_QUERY_PARAM = '_mbv';

export function getRunningBuildNumber(): number {
  if (typeof __MEADOWBEE_BUILD__ !== 'undefined' && typeof __MEADOWBEE_BUILD__.number === 'number') {
    return __MEADOWBEE_BUILD__.number;
  }
  return APP_BUILD_NUMBER;
}

/** Safely parses a /version.json payload; returns null if malformed. */
export function parseVersionManifest(raw: unknown): LiveVersionManifest | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const buildNumber = Number(obj.buildNumber);
  if (!Number.isInteger(buildNumber) || buildNumber <= 0) return null;
  return {
    buildNumber,
    stamp: typeof obj.stamp === 'string' ? obj.stamp : '',
    builtAt: typeof obj.builtAt === 'string' ? obj.builtAt : '',
    shortSha: typeof obj.shortSha === 'string' ? obj.shortSha : '',
  };
}

/** True strictly when the server build number is newer than the running bundle. */
export function isNewerBuild(runningBuild: number, liveBuild: number): boolean {
  return Number.isInteger(liveBuild) && liveBuild > runningBuild;
}

/**
 * Builds a cache-busting same-origin URL (`?_mbv=<targetBuild>`) so iOS Safari and
 * Android Chrome installed PWAs cannot reload a stale disk-cached `index.html`.
 */
export function buildCacheBustedUpgradeUrl(currentHref: string, targetBuild: number): string {
  try {
    const url = new URL(currentHref);
    url.searchParams.set(UPGRADE_QUERY_PARAM, String(targetBuild));
    return url.toString();
  } catch {
    return currentHref;
  }
}

/**
 * Strips the temporary `_mbv` cache-busting param once the fresh build has mounted.
 * Returns the cleaned URL string if the param was present, or null if untouched.
 */
export function stripUpgradeQueryParam(currentHref: string): string | null {
  try {
    const url = new URL(currentHref);
    if (!url.searchParams.has(UPGRADE_QUERY_PARAM)) return null;
    url.searchParams.delete(UPGRADE_QUERY_PARAM);
    return url.toString();
  } catch {
    return null;
  }
}

export function cleanUpgradeQueryParamFromUrl(): void {
  if (typeof window === 'undefined' || !window.history?.replaceState) return;
  const cleaned = stripUpgradeQueryParam(window.location.href);
  if (cleaned) {
    try {
      window.history.replaceState(null, '', cleaned);
    } catch {
      // Ignore history API restrictions
    }
  }
}

/**
 * Loop-protection check: returns true only if we have NOT already attempted an upgrade
 * to `targetBuild` within the cooldown window (prevents reload loops during CDN rollout).
 */
export function shouldAttemptUpgrade(
  guard: UpgradeGuardRecord | null,
  targetBuild: number,
  nowMs: number = Date.now(),
  cooldownMs: number = UPGRADE_GUARD_COOLDOWN_MS
): boolean {
  if (!guard) return true;
  if (guard.targetBuild !== targetBuild) return true;
  return nowMs - guard.attemptedAtMs >= cooldownMs;
}

export function readUpgradeGuard(): UpgradeGuardRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(UPGRADE_GUARD_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UpgradeGuardRecord>;
    if (typeof parsed.targetBuild !== 'number' || typeof parsed.attemptedAtMs !== 'number') {
      return null;
    }
    return { targetBuild: parsed.targetBuild, attemptedAtMs: parsed.attemptedAtMs };
  } catch {
    return null;
  }
}

export function recordUpgradeAttempt(targetBuild: number, nowMs: number = Date.now()): void {
  if (typeof window === 'undefined') return;
  try {
    const record: UpgradeGuardRecord = { targetBuild, attemptedAtMs: nowMs };
    window.sessionStorage.setItem(UPGRADE_GUARD_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore private-browsing storage restrictions
  }
}

export function clearUpgradeGuard(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(UPGRADE_GUARD_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Fetches the live uncached /version.json from the server with a tight timeout so
 * offline launches never stall.
 */
export async function fetchLiveVersionManifest(
  timeoutMs: number = PREBOOT_FETCH_TIMEOUT_MS
): Promise<LiveVersionManifest | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      cache: 'no-store',
      signal: controller.signal,
      headers: {
        'Cache-Control': 'no-cache',
      },
    });
    if (!res.ok) return null;
    const json: unknown = await res.json();
    return parseVersionManifest(json);
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Checks whether a newer build is live and allowed by the one-shot loop guard.
 * Returns the live manifest if an upgrade should run immediately, or null otherwise.
 */
export async function checkForPendingUpdate(): Promise<LiveVersionManifest | null> {
  const runningBuild = getRunningBuildNumber();
  const live = await fetchLiveVersionManifest();
  if (!live) return null;
  if (!isNewerBuild(runningBuild, live.buildNumber)) {
    // Running build is already up to date — clear any prior upgrade guard.
    clearUpgradeGuard();
    return null;
  }
  const guard = readUpgradeGuard();
  if (!shouldAttemptUpgrade(guard, live.buildNumber)) {
    return null;
  }
  return live;
}

/**
 * Clears ONLY browser Cache Storage buckets (app assets & cached HTML) and optionally
 * unregisters stale Service Workers so the next navigation loads fresh from the server.
 * Strictly preserves IndexedDB (Firebase Auth + 4,075-word offline dictionary) and
 * localStorage (user preferences) completely untouched.
 */
export async function evictAppCachesAndRefreshSw(
  options: { unregisterSw?: boolean } = {}
): Promise<void> {
  if (typeof window === 'undefined') return;
  const unregisterSw = options.unregisterSw ?? true;

  // 1. Delete all Cache Storage buckets (stale HTML / old JS / legacy Workbox precaches).
  if ('caches' in window) {
    try {
      const keys = await window.caches.keys();
      await Promise.allSettled(keys.map((key) => window.caches.delete(key)));
    } catch {
      // Continue even if Cache Storage is unavailable
    }
  }

  // 2. Unregister stale Service Workers (or trigger update) with a 2s safety cap so mobile PWAs never hang.
  if ('serviceWorker' in navigator) {
    try {
      if (unregisterSw) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.race([
          Promise.allSettled(regs.map((reg) => reg.unregister())),
          new Promise<void>((resolve) => window.setTimeout(resolve, 2_000)),
        ]);
      } else {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await Promise.race([
            reg.update().catch(() => undefined),
            new Promise<void>((resolve) => window.setTimeout(resolve, 1_500)),
          ]);
          if (reg.waiting) {
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          }
        }
      }
    } catch {
      // Continue to reload cleanly
    }
  }
}

/**
 * User-triggered update check (from mobile Family Accounts or Help).
 * Bypasses the 60s cooldown guard, checks live /version.json, and if newer,
 * cleanly unregisters old SWs, clears Cache Storage, and navigates to the new build.
 */
export async function forceCheckAndApplyUpdate(): Promise<ManualUpdateCheckResult> {
  const runningBuild = getRunningBuildNumber();
  const live = await fetchLiveVersionManifest(4_000);
  if (!live) {
    return { status: 'offline', runningBuild };
  }
  if (isNewerBuild(runningBuild, live.buildNumber)) {
    recordUpgradeAttempt(live.buildNumber);
    await evictAppCachesAndRefreshSw({ unregisterSw: true });
    window.location.replace(buildCacheBustedUpgradeUrl(window.location.href, live.buildNumber));
    return { status: 'updating', runningBuild, liveBuild: live.buildNumber };
  }
  clearUpgradeGuard();
  return { status: 'up-to-date', runningBuild, liveBuild: live.buildNumber };
}

/**
 * Hard-refreshes the installed PWA shell (unregisters SW + clears Cache Storage,
 * preserving IndexedDB word list & login) and reloads from the server.
 */
export async function forceHardRefreshApp(): Promise<void> {
  const runningBuild = getRunningBuildNumber();
  clearUpgradeGuard();
  await evictAppCachesAndRefreshSw({ unregisterSw: true });
  window.location.replace(buildCacheBustedUpgradeUrl(window.location.href, runningBuild));
}
