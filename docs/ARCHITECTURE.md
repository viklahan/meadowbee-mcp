<div align="center">

# 🏗️ MeadowBee — Architecture & Tech Stack

### How MeadowBee combines a warm storybook UI, offline-first PWA engineering, and privacy-scoped cloud sync

[![Back to README](https://img.shields.io/badge/Back_to_README-2A7D4F?style=for-the-badge)](../README.md)
[![Self-Hosting Guide](https://img.shields.io/badge/Self--Hosting_Guide-1F6899?style=for-the-badge)](SELF_HOSTING_GUIDE.md)

</div>

---

## 1. High-Level System Architecture

MeadowBee runs as a **zero-backend-required single-page PWA** served via static edge hosting (AWS Amplify) with Firebase Authentication and Cloud Firestore for optional multi-device family sync. All audio speech synthesis, scoring math, guided revision loops, and high-resolution sticker rendering execute directly in the browser for instant responsiveness and full offline support.

```mermaid
flowchart TD
    subgraph Browser["📱 Browser / Installed PWA Runtime"]
        Entry["src/main.tsx<br/>Pre-Boot Version Gate"]
        Updater["src/utils/appUpdater.ts<br/>Cache Hygiene & Reload Guard"]
        App["src/App.tsx + Context Providers<br/>Theme · Family · Navigation"]

        subgraph Views["Storybook Views & Studios"]
            Landing["LandingPage + BeeSwarmHeader<br/>WebsiteTourModal (?tour=1)"]
            Practice["VoiceBee · LetterScramble<br/>MeadowMap · RevisionQueue"]
            Rewards["BadgesView · RewardsVault<br/>StickerPackGiveaway (?stickers=free)"]
            Parent["ParentHub · CSV Importer<br/>Printable Study Sheets"]
        end

        subgraph Engines["Client Engines"]
            Scoring["Mastery & Scoring Engine<br/>Dual Points · 3-Round Red→Green"]
            TTS["Web Speech API<br/>Voice Judge & Pronunciation"]
            Canvas["HTML5 Canvas Studio<br/>1024px Die-Cut PNG & 300 DPI Sheet"]
        end

        subgraph Storage["Local Persistence & Offline Layer"]
            SW["Workbox Service Worker (src/sw.ts)<br/>Precache + Runtime Cache"]
            IDB["IndexedDB Word Cache<br/>Offline Word Banks"]
            LS["localStorage<br/>Theme · Local Fallback · Update Guard"]
        end
    end

    subgraph Edge["☁️ Hosting & Cloud Services"]
        Amplify["AWS Amplify CDN<br/>customHttp.yml Cache Headers"]
        Auth["Firebase Authentication<br/>Google Account Picker + Email/Pass"]
        Firestore["Cloud Firestore<br/>Family Profiles · Words · Rewards"]
    end

    Entry --> Updater
    Updater -->|"Build match"| App
    Updater -->|"New build detected"| SW
    App --> Views
    Views --> Engines
    App <--> Storage
    App <-->|"onSnapshot + writes"| Firestore
    App -->|"signInWithPopup"| Auth
    Amplify -->|"HTML / JS / CSS / version.json"| Browser
```

---

## 2. Pre-Boot Self-Healing PWA Updater

One of the trickiest failure modes in mobile PWAs (especially installed on iOS Safari and Android Chrome) is a stale Service Worker serving mismatched hashed JS chunks after a new release.

MeadowBee solves this with a **pre-boot version check** in `src/utils/appUpdater.ts` paired with `customHttp.yml` no-cache headers and a build-time Vite plugin that emits `dist/version.json` with `APP_BUILD_NUMBER`.

```mermaid
sequenceDiagram
    autonumber
    participant User as 📱 Installed PWA / Browser
    participant Main as src/main.tsx (Pre-Boot)
    participant Edge as AWS Amplify (/version.json)
    participant SW as Service Worker & CacheStorage
    participant React as React 19 App Tree

    User->>Main: Launch MeadowBee
    Main->>Edge: fetch('/version.json?t=...', { cache: 'no-store' })
    alt Offline or network timeout
        Edge--xMain: Network unavailable
        Main->>React: Mount immediately from offline SW cache
    else Server build == APP_BUILD_NUMBER
        Edge-->>Main: { build: 9 } (matches local build 9)
        Main->>React: Mount React 19 App cleanly
    else Server build > APP_BUILD_NUMBER
        Edge-->>Main: { build: 10 } (newer than local build 9)
        Main->>SW: Unregister active Service Workers
        Main->>SW: Delete all CacheStorage buckets
        Main->>User: window.location.replace('?_v=10') (once-per-build loop guard)
        User->>Edge: Fetch fresh index.html + Build #10 assets
        Edge-->>React: Mount updated Build #10
    end
```

### Cache Strategy Matrix (`customHttp.yml` + `vite.config.ts`)

| Asset Pattern | HTTP `Cache-Control` | Service Worker Strategy | Purpose |
| :--- | :--- | :--- | :--- |
| `/index.html`, `/`, `/version.json` | `no-cache, no-store, must-revalidate` | Network-only / fresh check | Always detect new builds instantly |
| `/sw.js`, `/manifest.webmanifest` | `no-cache, no-store, must-revalidate` | Browser SW update check | Prevent pinned old Service Workers |
| `/assets/*` (content-hashed JS/CSS/images) | `public, max-age=31536000, immutable` | Workbox Precache | Instant offline loads & zero wasted bandwidth |
| `/tour/*` (high-res README/Tour screenshots) | Standard CDN cache | **Excluded** via `globIgnores: ['**/tour/**']` | Keeps the installed PWA precache lean and fast |

---

## 3. Dual-Layer Cloud Sync, Auth & Security Model

MeadowBee supports **multiple kid spellers under one Parent Google Account** without ever leaking data between families.

```mermaid
flowchart LR
    subgraph AuthLayer["🔐 Authentication"]
        GSignIn["GoogleAuthProvider<br/>prompt: 'select_account'"]
        EmailAuth["Email / Password Auth"]
        LocalMode["Guest / Local Family Mode"]
    end

    subgraph DataLayer["🗂️ Family Data Architecture"]
        FamDoc["families/{familyUid}<br/>parentPinHash · activeKidId · settings"]
        KidsSub["families/{familyUid}/kids/{kidId}<br/>points · lifetimePoints · streak · badges · wishes"]
        ListsSub["families/{familyUid}/customLists/{listId}<br/>parent-imported CSV/TXT word lists"]
        PublicBank["publicWords / Built-in Curriculum<br/>Tier 1, 2, 3 Meadow Words"]
    end

    subgraph OfflineCache["💾 Offline Resilience"]
        IDBCache["IndexedDB<br/>Cached Word Definitions & Lists"]
        FSOffline["Firestore Persistence<br/>Queued Mutations Sync on Reconnect"]
    end

    GSignIn -->|"request.auth.uid == familyUid"| FamDoc
    EmailAuth -->|"request.auth.uid == familyUid"| FamDoc
    FamDoc --> KidsSub
    FamDoc --> ListsSub
    LocalMode --> IDBCache
    KidsSub <--> FSOffline
    PublicBank --> IDBCache
```

### Security Highlights
- **Explicit Account Picker**: `GoogleAuthProvider.setCustomParameters({ prompt: 'select_account' })` ensures families sharing a computer or tablet always choose the intended Google account.
- **Strict Tenant Isolation**: `firestore.rules` verifies `request.auth != null && request.auth.uid == familyUid` on every read/write to family profiles, kid progress, custom word lists, and wishes.
- **No Secrets in Client Bundle**: Optional Merriam-Webster API enrichment (`scripts/enrich-from-mw.ts`) runs strictly as a local CLI tool reading `MW_API_KEY` from `.env`, never exposed to browser clients.
- **Parent PIN Protection**: Changing custom word lists, approving wishes, or modifying kid profiles inside the app requires the family's 4-digit Parent PIN.

---

## 4. Spelling Mastery & Guided Revision State Machine

MeadowBee's learning loop balances **challenge** and **emotional safety**. Every word progresses through a clear mastery lifecycle, while points are split into **Spendable Points** and **Lifetime Rank Points** so kids are never penalized for enjoying their rewards.

```mermaid
stateDiagram-v2
    [*] --> NewWord: Assigned in Daily Bouquet or Stage

    NewWord --> Mastered: Spelled correctly on 1st try\n(+Points & +Lifetime Rank)
    NewWord --> RedRevision: Missed word\n(Gentle visual diff shown)

    RedRevision --> OrangeRevision: Round 1 Guided Practice\n(Spelled correctly)
    RedRevision --> RedRevision: Needs another try\n(Letter-by-letter hint)

    OrangeRevision --> GreenCheck: Round 2 Recall\n(Spelled correctly)
    OrangeRevision --> RedRevision: Missed again

    GreenCheck --> Mastered: Round 3 Independent Spelling\n(Red → Green Mastery Bonus!)
    GreenCheck --> OrangeRevision: Missed again

    Mastered --> BossReview: Appears in Stage 4 / 8 / 12\nBoss Milestone
    BossReview --> Mastered: Confirmed Champion Spelling
```

---

## 5. Tech Stack Rationale Matrix

| Category | Package / API | Version | Role in MeadowBee |
| :--- | :--- | :--- | :--- |
| **Core Framework** | `react` & `react-dom` | `19.0.1` | Component architecture, concurrent rendering, hooks-based state |
| **Language** | `typescript` | `7.0.2` | Strict compile-time safety across word schemas, revision queues, and sticker layouts |
| **Build Tool** | `vite` & `@vitejs/plugin-react` | `8.3.0` | Ultra-fast HMR in dev, tree-shaken ES module bundles & custom `version.json` emitter |
| **Styling** | `tailwindcss` & `@tailwindcss/vite` | `4.3.3` | Utility-first Beuk Studio storybook design tokens with class-based Day/Night theming |
| **Animation & Icons** | `motion`, `lucide-react` | `12.23`, `0.546` | Tactile card springs, bee swarm accents, clean rounded iconography |
| **PWA** | `vite-plugin-pwa` | `2.0.0` | `injectManifest` custom Service Worker (`src/sw.ts`) + Web App Manifest |
| **Cloud Backend** | `firebase` | `13.5.1` | Google & Email Auth + real-time Cloud Firestore family sync |
| **Audio & Export** | Web Speech API & HTML5 Canvas | Browser Native | Zero-latency spoken pronunciations + `1024px` PNG & `300 DPI` US Letter sticker sheet generation |
| **Testing & Rules** | `tsx --test`, `tsc`, `@firebase/eslint-plugin-security-rules` | Built-in | 73+ unit tests, zero-error type checking, and Firestore security-rule checks |

---

## 6. Repository Directory Map

```text
meadowbee/
├── public/
│   ├── manifest.webmanifest          # PWA install manifest & icons
│   ├── tour/                         # Hero banner + 10 desktop/mobile screenshots (excluded from SW precache)
│   └── assets/aistudio/              # Official MeadowBee seal emblem
├── src/
│   ├── main.tsx                      # Pre-boot updater gate & React mount
│   ├── App.tsx                       # Root navigation, ?tour=1 & ?stickers=free deep links
│   ├── sw.ts                         # Custom Workbox injectManifest Service Worker
│   ├── buildVersion.ts               # Single source of truth for APP_BUILD_NUMBER
│   ├── components/
│   │   ├── LandingPage.tsx           # Living Day/Night welcome screen + bee swarm
│   │   ├── WebsiteTourModal.tsx      # 7-chapter interactive in-app tour
│   │   ├── StickerPackGiveaway.tsx   # Free 12-sticker preview & export studio
│   │   ├── MeadowMapView.tsx         # 12-stage storybook progression map
│   │   ├── PracticeSession.tsx       # Voice Spelling Bee & Letter Scramble engine
│   │   ├── BadgesView.tsx            # Rewards Vault, Cozy Meadow & Family Wishes
│   │   └── ParentHubModal.tsx        # Multi-kid admin, CSV import & printable sheets
│   ├── context/                      # ThemeContext (Day/Night) & FamilyContext (Auth/Firestore)
│   ├── data/                         # Curriculum word banks, badges, ranks & 12-sticker catalog
│   └── utils/                        # appUpdater, scoring, stickerExport, CSV parser + *.test.ts
├── scripts/
│   ├── capture-screenshots.mjs       # Reproducible headless Chromium screenshot generator
│   ├── check-rules.ts                # Automated Firestore security rules verifier
│   └── enrich-from-mw.ts             # Optional Merriam-Webster CLI enrichment tool
├── docs/                             # Complete family, PWA, sticker, tour & self-hosting guides
├── firestore.rules                   # Family-scoped Firestore security rules
├── customHttp.yml                    # AWS Amplify cache-control headers
└── vite.config.ts                    # Vite 8 + Tailwind v4 + PWA + version.json build config
```

---

<div align="center">

[**Read the Self-Hosting & Deployment Guide →**](SELF_HOSTING_GUIDE.md)

</div>
