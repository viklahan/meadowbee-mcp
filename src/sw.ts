/// <reference lib="es2022" />

export {};

interface PrecacheEntry {
  url: string;
  revision?: string | null;
}

interface SwWindowClient {
  id: string;
  url: string;
  focused?: boolean;
  visibilityState?: string;
  postMessage: (message: unknown) => void;
  navigate?: (url: string) => Promise<SwWindowClient | null>;
}

interface SwClients {
  claim: () => Promise<void>;
  matchAll: (options?: { type?: 'window' | 'worker' | 'sharedworker' | 'all'; includeUncontrolled?: boolean }) => Promise<SwWindowClient[]>;
}

interface SwExtendableEvent extends Event {
  waitUntil: (promise: Promise<unknown>) => void;
}

interface SwFetchEvent extends SwExtendableEvent {
  readonly request: Request;
  respondWith: (response: Response | Promise<Response>) => void;
}

interface SwMessageEvent extends SwExtendableEvent {
  readonly data: unknown;
}

interface SwGlobalScope {
  readonly location: Location;
  readonly clients: SwClients;
  __WB_MANIFEST?: Array<PrecacheEntry | string>;
  skipWaiting: () => Promise<void>;
  addEventListener: {
    (type: 'install' | 'activate', listener: (event: SwExtendableEvent) => void): void;
    (type: 'fetch', listener: (event: SwFetchEvent) => void): void;
    (type: 'message', listener: (event: SwMessageEvent) => void): void;
  };
}

declare global {
  interface Window {
    __WB_MANIFEST?: Array<PrecacheEntry | string>;
  }
}

const sw = self as unknown as SwGlobalScope;

const BUILD_NUMBER =
  typeof __MEADOWBEE_BUILD__ !== 'undefined' && typeof __MEADOWBEE_BUILD__.number === 'number'
    ? __MEADOWBEE_BUILD__.number
    : 10;

const APP_CACHE = `meadowbee-app-b${BUILD_NUMBER}`;
const PAGES_CACHE = `meadowbee-pages-b${BUILD_NUMBER}`;
const FONTS_CACHE = 'meadowbee-fonts-v1';
const ALLOWED_CACHES = new Set([APP_CACHE, PAGES_CACHE, FONTS_CACHE]);

const NETWORK_FIRST_TIMEOUT_MS = 3000;

// vite-plugin-pwa replaces literal self.__WB_MANIFEST with the hashed build asset list at build time.
const rawManifest: Array<PrecacheEntry | string> = self.__WB_MANIFEST || [];

function normalizePrecacheUrls(entries: Array<PrecacheEntry | string>): string[] {
  const seen = new Set<string>();
  const urls: string[] = [];
  for (const entry of entries) {
    const rawUrl = typeof entry === 'string' ? entry : entry?.url;
    if (!rawUrl) continue;
    // Never cache HTML or version manifests in the static asset cache.
    if (
      rawUrl === '/' ||
      rawUrl === 'index.html' ||
      rawUrl === '/index.html' ||
      rawUrl.endsWith('version.json') ||
      rawUrl.endsWith('sw.js')
    ) {
      continue;
    }
    const absoluteUrl = new URL(rawUrl, sw.location.origin).href;
    if (!seen.has(absoluteUrl)) {
      seen.add(absoluteUrl);
      urls.push(absoluteUrl);
    }
  }
  return urls;
}

async function precacheAssets(): Promise<void> {
  const urls = normalizePrecacheUrls(rawManifest);
  if (urls.length === 0) return;

  const cache = await caches.open(APP_CACHE);
  // Fetch each asset resiliently so a single flaky mobile image request can never block
  // a critical Service Worker upgrade from installing and rescuing stale tabs.
  await Promise.allSettled(
    urls.map(async (url) => {
      try {
        const res = await fetch(new Request(url, { cache: 'reload' }));
        if (res.ok) {
          await cache.put(url, res);
        }
      } catch {
        // Skip transiently unreachable assets; runtime network fallback handles them later.
      }
    })
  );
}

sw.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      await precacheAssets();
      await sw.skipWaiting();
    })()
  );
});

sw.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const existingNames = await caches.keys();
      const staleNames = existingNames.filter((name) => !ALLOWED_CACHES.has(name));
      await Promise.all(staleNames.map((name) => caches.delete(name)));

      await sw.clients.claim();

      const sweptLegacyCache = staleNames.length > 0;
      const windowClients = await sw.clients.matchAll({
        type: 'window',
        includeUncontrolled: false,
      });

      await Promise.allSettled(
        windowClients.map(async (client) => {
          try {
            client.postMessage({
              type: 'MEADOWBEE_SW_ACTIVATED',
              buildNumber: BUILD_NUMBER,
              sweptLegacyCache,
            });
          } catch {
            // Ignore messaging errors on closing tabs.
          }

          // When upgrading from an older/legacy cache (including pre-Dec-17 builds that had
          // no controllerchange reload listener), force-navigate controlled same-origin windows
          // so stuck desktop browsers and phone PWAs jump straight into the fresh release.
          if (sweptLegacyCache && typeof client.navigate === 'function') {
            try {
              const targetUrl = new URL(client.url);
              if (
                targetUrl.origin === sw.location.origin &&
                !targetUrl.pathname.startsWith('/__/auth/')
              ) {
                await client.navigate(client.url);
              }
            } catch {
              // Some browsers disallow navigate() on inactive or unloading tabs; postMessage handles them.
            }
          }
        })
      );
    })()
  );
});

sw.addEventListener('message', (event) => {
  const data = event.data as { type?: string } | null;
  if (data?.type === 'SKIP_WAITING') {
    event.waitUntil(sw.skipWaiting());
  }
});

function isBypassedPath(url: URL): boolean {
  const path = url.pathname;
  return (
    path === '/version.json' ||
    path === '/sw.js' ||
    path === '/registerSW.js' ||
    path.startsWith('/__/auth/') ||
    path.startsWith('/api/')
  );
}

function isFontOrigin(url: URL): boolean {
  return url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com';
}

async function fetchWithTimeout(request: Request, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(request, { cache: 'no-store', signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function handleNavigationRequest(request: Request): Promise<Response> {
  const pagesCache = await caches.open(PAGES_CACHE);
  try {
    const fresh = await fetchWithTimeout(request, NETWORK_FIRST_TIMEOUT_MS);
    if (fresh && (fresh.ok || fresh.type === 'opaque')) {
      void pagesCache.put(request, fresh.clone());
    }
    return fresh;
  } catch {
    const cached = (await pagesCache.match(request)) || (await pagesCache.match('/'));
    if (cached) return cached;
    return fetch(request);
  }
}

async function handleCacheFirst(request: Request, cacheName: string): Promise<Response> {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && (response.ok || response.type === 'opaque')) {
    void cache.put(request, response.clone());
  }
  return response;
}

sw.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url: URL;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Never cache live version manifests, Service Worker scripts, or auth/API routes.
  if (url.origin === sw.location.origin && isBypassedPath(url)) {
    return;
  }

  // Page navigations: always NetworkFirst so online users receive the newest index.html.
  if (request.mode === 'navigate' && url.origin === sw.location.origin) {
    event.respondWith(handleNavigationRequest(request));
    return;
  }

  // Google Fonts: CacheFirst for crisp offline typography.
  if (isFontOrigin(url)) {
    event.respondWith(handleCacheFirst(request, FONTS_CACHE));
    return;
  }

  // Same-origin static assets (hashed JS/CSS/images/icons): serve from versioned APP_CACHE.
  if (url.origin === sw.location.origin) {
    event.respondWith(handleCacheFirst(request, APP_CACHE));
  }
});
