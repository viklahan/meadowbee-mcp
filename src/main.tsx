import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { UpdatingSplash } from './components/PreBootUpdater.tsx';
import { PRODUCTION_APP_URL, isLocalhostOrigin } from './hooks/usePWAInstall';
import {
  buildCacheBustedUpgradeUrl,
  checkForPendingUpdate,
  cleanUpgradeQueryParamFromUrl,
  evictAppCachesAndRefreshSw,
  getRunningBuildNumber,
  recordUpgradeAttempt,
} from './utils/appUpdater';
import './index.css';

const rootEl = document.getElementById('root')!;
const root = createRoot(rootEl);

let isUpgrading = false;

async function triggerUpgradeReload(targetBuild: number): Promise<void> {
  if (isUpgrading) return;
  isUpgrading = true;
  const currentBuild = getRunningBuildNumber();
  recordUpgradeAttempt(targetBuild);
  root.render(<UpdatingSplash currentBuild={currentBuild} targetBuild={targetBuild} />);
  await evictAppCachesAndRefreshSw({ unregisterSw: true });
  window.location.replace(buildCacheBustedUpgradeUrl(window.location.href, targetBuild));
}

function setupLocalhostCleanup(): void {
  // Clean up any stale local dev service workers so local dev never serves a cached shell.
  if ('serviceWorker' in navigator) {
    void navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((reg) => {
        void reg.unregister();
      });
    });
  }
  if ('caches' in window) {
    void caches.keys().then((keys) => {
      keys.forEach((key) => {
        if (key.includes('workbox') || key.includes('precache') || key.includes('meadowbee')) {
          void caches.delete(key);
        }
      });
    });
  }

  // If the user opened an old installed PWA shortcut pointing at 127.0.0.1/localhost,
  // send it straight to the live production site.
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  if (isStandalone) {
    window.location.replace(PRODUCTION_APP_URL);
  }
}

function setupProductionServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;

  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloadedForSw = false;

  const reloadOnceForSw = () => {
    if (!hadController || reloadedForSw || isUpgrading) return;
    reloadedForSw = true;
    window.location.reload();
  };

  navigator.serviceWorker.addEventListener('controllerchange', reloadOnceForSw);

  // Listen for activation broadcasts from our self-healing Service Worker.
  navigator.serviceWorker.addEventListener('message', (event) => {
    const data = event.data as { type?: string; buildNumber?: number } | null;
    if (
      data?.type === 'MEADOWBEE_SW_ACTIVATED' &&
      typeof data.buildNumber === 'number' &&
      data.buildNumber > getRunningBuildNumber()
    ) {
      void triggerUpgradeReload(data.buildNumber);
    }
  });

  // Register our custom self-healing SW immediately, bypassing browser HTTP cache on /sw.js.
  void navigator.serviceWorker
    .register('/sw.js', { scope: '/', updateViaCache: 'none' })
    .then((reg) => reg.update())
    .catch(() => {
      // Registration may fail in restricted preview contexts; app still runs normally.
    });

  // Re-check for new releases when returning to a backgrounded browser tab or phone PWA.
  let lastResumeCheck = 0;
  const checkOnResume = (force = false) => {
    if (isUpgrading) return;
    const now = Date.now();
    if (!force && now - lastResumeCheck < 30_000) return;
    lastResumeCheck = now;

    void navigator.serviceWorker
      .getRegistration()
      .then((reg) => reg?.update())
      .catch(() => undefined);

    void checkForPendingUpdate().then((live) => {
      if (live) {
        void triggerUpgradeReload(live.buildNumber);
      }
    });
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checkOnResume();
    }
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      checkOnResume(true);
    }
  });
}

async function bootstrap(): Promise<void> {
  cleanUpgradeQueryParamFromUrl();

  if (typeof window !== 'undefined' && isLocalhostOrigin(window.location.hostname)) {
    setupLocalhostCleanup();
    root.render(<App />);
    return;
  }

  // Pre-boot version gate: check /version.json before mounting the main app so stale
  // browsers and phone PWAs auto-evict old caches and reload before the app ever opens.
  const pendingUpdate = await checkForPendingUpdate();
  if (pendingUpdate) {
    await triggerUpgradeReload(pendingUpdate.buildNumber);
    return;
  }

  setupProductionServiceWorker();
  root.render(<App />);
}

void bootstrap();
