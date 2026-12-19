import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {execSync} from 'child_process';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

const BUILD_VERSION_PATH = path.resolve(process.cwd(), 'src/buildVersion.ts');

function readAppBuildNumber(): number {
  try {
    const src = fs.readFileSync(BUILD_VERSION_PATH, 'utf8');
    const match = src.match(/APP_BUILD_NUMBER\s*=\s*(\d+)/);
    if (match) return Number(match[1]);
  } catch {
    // Fall back to 1
  }
  return 1;
}

function formatBuildStamp(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}.${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}`;
}

function detectShortSha(): string {
  const envSha = process.env.AWS_COMMIT_ID || process.env.GITHUB_SHA || process.env.VERCEL_GIT_COMMIT_SHA;
  if (envSha && envSha.trim().length >= 7) {
    return envSha.trim().slice(0, 7);
  }
  try {
    return execSync('git rev-parse --short HEAD', {stdio: ['ignore', 'pipe', 'ignore']})
      .toString()
      .trim()
      .slice(0, 7);
  } catch {
    return '';
  }
}

export default defineConfig(() => {
  const now = new Date();
  const buildInfo = {
    number: readAppBuildNumber(),
    stamp: formatBuildStamp(now),
    builtAt: now.toISOString(),
    shortSha: detectShortSha(),
  };

  return {
    define: {
      __MEADOWBEE_BUILD__: JSON.stringify(buildInfo),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.ts',
        registerType: 'autoUpdate',
        injectRegister: null,
        manifest: {
          id: '/',
          name: 'MeadowBee Spelling',
          short_name: 'MeadowBee',
          description:
            'Kid-safe sunny storybook spelling bee practice app with voice recognition, stage map, rewards vault, and Parent Hub.',
          theme_color: '#FBFDF7',
          background_color: '#FBFDF7',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: '/',
          scope: '/',
          categories: ['education', 'kids', 'games'],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        injectManifest: {
          // Exclude HTML and chat attachments from precache so navigations always use NetworkFirst.
          globPatterns: ['**/*.{js,css,ico,png,jpg,svg,woff,woff2}'],
          globIgnores: ['**/assets/aistudio/image_*.png', '**/assets/aistudio/AISelect_*', '**/tour/**'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        },
        devOptions: {
          // Keep Service Worker disabled on local dev servers; enabled only in AI Studio preview.
          enabled: process.env.DISABLE_HMR === 'true',
          type: 'module',
        },
      }),
      // Emits /version.json in both dev and production builds so the pre-boot updater can
      // compare the live server build number against the running bundle before the app opens.
      {
        name: 'meadowbee-version-manifest',
        configureServer(server) {
          server.middlewares.use('/version.json', (_req, res) => {
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.end(
              JSON.stringify({
                buildNumber: buildInfo.number,
                stamp: buildInfo.stamp,
                builtAt: buildInfo.builtAt,
                shortSha: buildInfo.shortSha,
              })
            );
          });
        },
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(process.cwd(), 'dist');
          if (!fs.existsSync(distDir)) return;
          fs.writeFileSync(
            path.join(distDir, 'version.json'),
            JSON.stringify(
              {
                buildNumber: buildInfo.number,
                stamp: buildInfo.stamp,
                builtAt: buildInfo.builtAt,
                shortSha: buildInfo.shortSha,
              },
              null,
              2
            ) + '\n',
            'utf8'
          );
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(process.cwd(), 'dist');
          const srcAssets = path.resolve(process.cwd(), 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(process.cwd(), '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
