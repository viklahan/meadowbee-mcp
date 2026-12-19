# 📜 Changelog

All notable changes to **MeadowBee (by Beuk Studio)** are documented here. Build numbers match `APP_BUILD_NUMBER` in `src/buildVersion.ts` and the `/version.json` pre-boot PWA updater.

---

## Build #10 — True Download-Once 4,075-Word Caching & Bulletproof Mobile PWA Updates
- **Improved** official word-list loading (`officialListRemote.ts`) to be true **Download-Once Cache-First**: once all 4,075 words are stored in IndexedDB, phones open straight into all 4,075 words with **0 Firestore reads** on startup and perform a quiet background version check at most once every 7 days.
- **Added** automatic Firebase ID-token refresh retry, per-chunk cellular retry, automatic reconnect recovery (`online` + app resume), and a one-tap **Retry 4,075-Word Download** button if a fresh install starts offline.
- **Hardened** the mobile PWA updater (`appUpdater.ts` & `main.tsx`) to unregister stale Service Workers, clear only HTTP Cache Storage (preserving IndexedDB & login), and navigate via a cache-busting query param (`?_mbv=N`) that cleans itself up after booting.
- **Added** a mobile-friendly **App Version & Offline Word Bank** card inside **Family Accounts** and **Help → Android & Offline** displaying the live Build #, cached word count, **Check for App Update**, and **Reload Word List** actions.

## Build #9 — Interactive Website Tour & Open-Source Storybook Showcase
- **Added** interactive 7-chapter **Website Tour** modal (`WebsiteTourModal.tsx`) accessible via the **Tour** button on the welcome page, the `?tour=1` deep link, and **Take Visual Tour** inside the Help Guide.
- **Added** Day/Night, Desktop/Mobile, and Voice Bee/Scramble chapter switchers with keyboard navigation (`←`, `→`, `Esc`).
- **Added** custom 16:9 Beuk Studio storybook GitHub hero banner and 10 live desktop/mobile tour screenshots (`public/tour/`), excluded from the PWA Service Worker precache (`globIgnores`) to keep offline installs fast and lean.
- **Added** complete documentation suite: redesigned `README.md`, `docs/TOUR.md`, `docs/ARCHITECTURE.md` (with 4 Mermaid diagrams), `docs/PARENT_AND_KID_GUIDE.md`, `docs/PWA_OFFLINE_GUIDE.md`, `docs/STICKER_GIVEAWAY_GUIDE.md`, `docs/SELF_HOSTING_GUIDE.md`, `CONTRIBUTING.md`, and `.github/` issue & PR templates.
- **Fixed** dark-mode surface contrast on Boss Milestone and locked stage cards in `MeadowMapView.tsx`.

## Build #8 — Free 12-Sticker Pack Giveaway Studio
- **Added** the public **Free 12-Sticker Pack Giveaway** (`?stickers=free` deep link, welcome banner, and Rewards Vault entry) featuring 6 Meadow Characters and 6 Meadow & Crest Emblems.
- **Added** 6 custom die-cut character & hive illustrations (`Clover Bunny`, `Sunny Chick`, `Pippin Fox`, `Bluebell Owl`, `Daisy Lamb`, and `Golden Skep Hive`).
- **Added** 100% client-side HTML5 Canvas exporter (`src/utils/stickerExport.ts`) generating `1024×1024` transparent die-cut PNGs and `300 DPI` (`2550×3300 px`) US Letter printable sheets, backed by automated unit tests.

## Build #7 — Hybrid Native Phone Keyboard + Optional Letter Pad
- **Improved** Voice Spelling Bee input so tapping the answer box on phones and tablets opens the device's **native keyboard** (with autocorrect, autocapitalize, and spellcheck disabled).
- **Added** an instant **Letter Pad** toggle so kids and parents can switch between the native keyboard and the tactile on-screen A–Z keypad anytime.
- **Hardened** PWA update recovery with pre-boot `/version.json` cache busting and reload-loop protection.

## Build #6 — Google Account Picker & Multi-Family Auth Polish
- **Fixed** Google Sign-In silently auto-reusing a single cached Gmail session by enforcing `prompt: 'select_account'` on `GoogleAuthProvider`.
- **Improved** Family Accounts switcher UX and clearer error messaging for unauthorized preview domains.

## Build #5 — Pre-Boot Self-Healing PWA & Amplify Cache Hygiene
- **Added** `src/sw.ts` (`injectManifest` Workbox Service Worker) and `src/utils/appUpdater.ts` pre-boot version gate against `/version.json`.
- **Added** `customHttp.yml` no-cache headers for AWS Amplify (`index.html`, `sw.js`, `manifest.webmanifest`, `version.json`).

## Build #4 — Parent Hub, CSV/TXT Import & Printable Study Sheets
- **Added** 4-digit Parent PIN gate, bulk CSV/TXT custom word list importer (up to 100 words), and clean printable study sheets.
- **Added** Parent-approved **Family Wishes** alongside Spendable vs. Lifetime Rank Points.

## Build #3 — 12-Stage Meadow Map & Red → Green Guided Revision
- **Added** illustrated 12-stage Meadow Map across **Clover Valley**, **Honeybrook Ridge**, and **Summit Meadow** with Stages 4, 8, and 12 Boss Milestones.
- **Added** gentle 3-round **Red → Orange → Green** guided revision engine and automated mastery tests.

## Build #2 — Day & Night Storybook Theme & Bee Swarm Header
- **Added** automatic time-of-day **Sunlit Day Meadow** and **Starlit Night Meadow** palettes with interactive bee/firefly swarm animation.

## Build #1 — Initial MeadowBee Launch
- **Launched** Voice Spelling Bee, Letter Scramble, Daily Bouquet, Web Speech Bee Judge clues, Zinnia Bee's Cozy Meadow Rewards Vault, and Firebase family sync.
