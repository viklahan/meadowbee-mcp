<div align="center">

<img src="public/tour/hero-banner.jpg" alt="MeadowBee — Beuk Studio Storybook Meadow with Zinnia Bee, Clover Bunny, Sunny Chick, Pippin Fox, Bluebell Owl, and Daisy Lamb around the Golden Skep Hive" width="100%" />

<br />

<img src="public/assets/aistudio/MeadowBee_ee884594.png" alt="MeadowBee Official Seal" width="76" />

# MeadowBee 🐝✨

### A sunlit, storybook spelling bee sanctuary for families, classrooms & young spellers — by **Beuk Studio**

[![Live App](https://img.shields.io/badge/Live_App-meadowbee.amplify.app-2A7D4F?style=for-the-badge&logo=googlechrome&logoColor=white)](https://meadowbee.amplify.app/)
[![Interactive Tour](https://img.shields.io/badge/Interactive_Tour-7_Chapters-C27A0A?style=for-the-badge&logo=compass&logoColor=white)](https://meadowbee.amplify.app/?tour=1)
[![Free Sticker Pack](https://img.shields.io/badge/Free_Stickers-12_Die--Cut_PNGs-D95B43?style=for-the-badge&logo=sparkles&logoColor=white)](https://meadowbee.amplify.app/?stickers=free)

[![Build](https://img.shields.io/badge/Build-%2310-E8B931?style=flat-square&labelColor=233827)](CHANGELOG.md)
[![React 19](https://img.shields.io/badge/React-19-1F6899?style=flat-square&logo=react&logoColor=white)](docs/ARCHITECTURE.md)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)](docs/ARCHITECTURE.md)
[![Vite 8](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)](docs/ARCHITECTURE.md)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](docs/ARCHITECTURE.md)
[![PWA Offline](https://img.shields.io/badge/PWA-Offline_Ready-2A7D4F?style=flat-square&logo=pwa&logoColor=white)](docs/PWA_OFFLINE_GUIDE.md)
[![Firebase](https://img.shields.io/badge/Firebase-Auth_%26_Firestore-FFCA28?style=flat-square&logo=firebase&logoColor=1F2937)](docs/SELF_HOSTING_GUIDE.md)

<p>
  <a href="#-day--night-storybook-experience"><strong>✨ Day &amp; Night</strong></a> &nbsp;·&nbsp;
  <a href="#-visual-website-tour"><strong>🗺️ Visual Tour</strong></a> &nbsp;·&nbsp;
  <a href="#-meet-the-meadowbee-cast"><strong>🧸 Meet the Cast</strong></a> &nbsp;·&nbsp;
  <a href="#-free-12-sticker-pack-giveaway"><strong>🎨 Free Stickers</strong></a> &nbsp;·&nbsp;
  <a href="#%EF%B8%8F-architecture--tech-stack"><strong>🏗️ Architecture</strong></a> &nbsp;·&nbsp;
  <a href="#-quick-start"><strong>🚀 Quick Start</strong></a> &nbsp;·&nbsp;
  <a href="#-documentation-library"><strong>📚 Docs</strong></a>
</p>

</div>

---

> **Try MeadowBee right now — no install required:**
> - **Open the Live App:** [meadowbee.amplify.app](https://meadowbee.amplify.app/)
> - **Take the Live Interactive Tour (7 Chapters):** [meadowbee.amplify.app/?tour=1](https://meadowbee.amplify.app/?tour=1)
> - **Claim the Free 12-Sticker Pack (PNGs & US Letter Print Sheet):** [meadowbee.amplify.app/?stickers=free](https://meadowbee.amplify.app/?stickers=free)

---

## 🌻 Why MeadowBee?

Most spelling apps feel like loud arcade casinos or sterile worksheets. **MeadowBee** was crafted in the warm watercolor-and-linen aesthetic of a children's storybook—turning daily spelling bee practice into a gentle, deeply motivating habit that kids look forward to and parents actually love supervising.

| For Kids & Young Spellers | For Parents & Teachers | For Open-Source Builders |
| :--- | :--- | :--- |
| 🎙️ **Voice Spelling Bee** with spoken pronunciations, parts of speech, language of origin, definitions & example sentences | 👨‍👩‍👧 **Multi-Kid Family Accounts** under one Google sign-in with an account picker and a **4-digit Parent PIN** | ⚡ **Modern Stack:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Motion & Lucide |
| ⌨️ **Phone-Native + Letter Pad Input** — tap the answer box to use your phone's real keyboard, or toggle the tactile A–Z Letter Pad anytime | 📥 **Custom Word Lists** — paste or upload `.txt`/`.csv` lists (up to 100 words), or print clean study sheets | 📱 **Self-Healing Offline PWA** — `injectManifest` Service Worker + pre-boot `/version.json` auto-updater |
| 🗺️ **12-Stage Meadow Map** across 3 Bee Tiers with gentle Boss Milestones & **Red → Green** 3-round guided revision | 📊 **Parent Hub & Analytics** — spot tricky words, review mastery timelines, and celebrate streaks | 🔒 **Privacy-First Firestore Rules** — strict family-scoped data isolation verified by automated security checks |
| 🎁 **Meadow Rewards Vault** — spend earned points on cozy collectibles & real family wishes without ever shrinking Lifetime Rank! | 🖨️ **Free 12-Sticker Pack** — one-click transparent die-cut PNGs and ready-to-print 8.5×11" US Letter sheets | 🧪 **Tested & Maintainable** — 73+ unit tests covering scoring, revision loops, CSV imports & sticker exports |

---

## ☀️ Day & Night Storybook Experience

MeadowBee shifts gracefully from a **Sunlit Morning Meadow** to a **Starlit Firefly Meadow** based on the time of day—or whenever a speller taps the Sun/Moon toggle in the header. Even the animated bee swarm on the landing screen transforms into glowing fireflies that spell words across the sky.

<table>
  <tr>
    <td width="50%" align="center">
      <a href="docs/TOUR.md#chapter-1--the-living-storybook-welcome">
        <img src="public/tour/01-landing-day.png" alt="MeadowBee Sunlit Day Landing Page with animated bees spelling blackberry" />
      </a>
      <br />
      <sub><strong>☀️ Sunlit Day Meadow</strong> — Warm cream linen, blossoming apple branches &amp; interactive bee swarm</sub>
    </td>
    <td width="50%" align="center">
      <a href="docs/TOUR.md#chapter-1--the-living-storybook-welcome">
        <img src="public/tour/02-landing-night.png" alt="MeadowBee Starlit Night Landing Page with firefly bees spelling windmill" />
      </a>
      <br />
      <sub><strong>🌙 Starlit Night Meadow</strong> — Deep twilight blue-green &amp; soft golden firefly swarm for bedtime study</sub>
    </td>
  </tr>
</table>

---

## 🗺️ Visual Website Tour

Step inside MeadowBee with our demo speller **Clover**. Want the full 7-chapter walkthrough—including desktop & mobile PWA frames—right here on GitHub? Read the **[Full Visual Tour (`docs/TOUR.md`)](docs/TOUR.md)**, or experience it live inside the app at **[meadowbee.amplify.app/?tour=1](https://meadowbee.amplify.app/?tour=1)**.

<table>
  <tr>
    <td width="50%" align="center">
      <a href="docs/TOUR.md#chapter-2--the-daily-meadow-dashboard">
        <img src="public/tour/03-daily-meadow.png" alt="MeadowBee Daily Meadow Dashboard showing Clover with 540 points, 6-day streak, and Family Word of the Day" />
      </a>
      <br />
      <sub><strong>1. Daily Meadow Dashboard</strong> — Daily Bouquet, streaks, spendable vs. lifetime points &amp; Family Word of the Day</sub>
    </td>
    <td width="50%" align="center">
      <a href="docs/TOUR.md#chapter-3--voice-spelling-bee--letter-scramble">
        <img src="public/tour/04-voice-bee.png" alt="MeadowBee Voice Spelling Bee with native keyboard input, Letter Pad toggle, and Bee Judge clues" />
      </a>
      <br />
      <sub><strong>2. Voice Spelling Bee</strong> — Tap-to-type native keyboard + optional Letter Pad, Bee Judge hints &amp; spoken audio</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <a href="docs/TOUR.md#chapter-4--the-12-stage-meadow-map">
        <img src="public/tour/06-meadow-map.png" alt="MeadowBee 12-Stage Meadow Map across Clover Valley and Honeybrook Ridge" />
      </a>
      <br />
      <sub><strong>3. 12-Stage Meadow Map</strong> — Journey from Clover Valley to Summit Meadow with Boss Milestone stages</sub>
    </td>
    <td width="50%" align="center">
      <a href="docs/TOUR.md#chapter-5--rewards-vault--cozy-collectibles">
        <img src="public/tour/07-rewards-vault.png" alt="MeadowBee Rewards Vault with Zinnia Bee's Cozy Meadow and collectible gifts" />
      </a>
      <br />
      <sub><strong>4. Rewards Vault</strong> — Unlock watercolor collectibles &amp; parent-approved real-world family wishes</sub>
    </td>
  </tr>
</table>

<p align="center">
  <a href="docs/TOUR.md"><strong>➡️ Continue the Full 7-Chapter Visual Tour (including Letter Scramble &amp; Mobile PWA views)</strong></a>
</p>

---

## 🧸 Meet the MeadowBee Cast

Every character in MeadowBee encourages curiosity, kindness, and patient practice—and every single one is included as a free die-cut sticker!

<table>
  <tr>
    <td align="center" width="16.6%">
      <img src="src/assets/images/mascot_barnaby_bee_1797311374723.jpg" alt="Zinnia Bee" width="110" /><br />
      <strong>Zinnia Bee</strong><br />
      <sub><code>B-E-E-L-I-E-V-E</code></sub><br />
      <sub>Chief Meadow Speller</sub>
    </td>
    <td align="center" width="16.6%">
      <img src="src/assets/images/sticker_clover_bunny_1797622740889.jpg" alt="Clover Bunny" width="110" /><br />
      <strong>Clover Bunny</strong><br />
      <sub><code>C-L-O-V-E-R</code></sub><br />
      <sub>Lucky Pencil Buddy</sub>
    </td>
    <td align="center" width="16.6%">
      <img src="src/assets/images/sticker_sunny_chick_1797622741096.jpg" alt="Sunny Chick" width="110" /><br />
      <strong>Sunny Chick</strong><br />
      <sub><code>S-U-N-B-E-A-M</code></sub><br />
      <sub>Bright Morning Reader</sub>
    </td>
    <td align="center" width="16.6%">
      <img src="src/assets/images/sticker_pippin_fox_1797622742151.jpg" alt="Pippin Fox" width="110" /><br />
      <strong>Pippin Fox</strong><br />
      <sub><code>S-T-O-R-Y-B-O-O-K</code></sub><br />
      <sub>Starry Tale Collector</sub>
    </td>
    <td align="center" width="16.6%">
      <img src="src/assets/images/sticker_bluebell_owl_1797622743774.jpg" alt="Bluebell Owl" width="110" /><br />
      <strong>Bluebell Owl</strong><br />
      <sub><code>L-A-N-T-E-R-N</code></sub><br />
      <sub>Twilight Word Scholar</sub>
    </td>
    <td align="center" width="16.6%">
      <img src="src/assets/images/sticker_daisy_lamb_1797622744709.jpg" alt="Daisy Lamb" width="110" /><br />
      <strong>Daisy Lamb</strong><br />
      <sub><code>W-I-L-D-F-L-O-W-E-R</code></sub><br />
      <sub>Gentle Meadow Dreamer</sub>
    </td>
  </tr>
</table>

---

## 🎨 Free 12-Sticker Pack Giveaway

We believe joyful study rewards should be free for every family and classroom. MeadowBee includes a built-in **Free 12-Sticker Pack Studio** (6 Meadow Characters + 6 Meadow & Crest Emblems) accessible with **no sign-in required**:

<div align="center">
  <a href="https://meadowbee.amplify.app/?stickers=free">
    <img src="public/tour/08-sticker-giveaway.png" alt="MeadowBee Free 12-Sticker Pack Giveaway Studio" width="90%" />
  </a>
</div>

- **Transparent Die-Cut PNGs (`1024×1024`)**: Crisp white vinyl borders ready for iMessage, WhatsApp, GoodNotes, Cricut & Silhouette cutters.
- **US Letter Print Sheet (`8.5×11" @ 300 DPI`)**: One click downloads a print-ready 12-sticker sheet (`2550×3300 px`) sized for home inkjet & matte vinyl sticker paper.
- **Full Showcase & Print Tips**: See **[`docs/STICKER_GIVEAWAY_GUIDE.md`](docs/STICKER_GIVEAWAY_GUIDE.md)** or claim them directly at **[meadowbee.amplify.app/?stickers=free](https://meadowbee.amplify.app/?stickers=free)**.

---

## 🏗️ Architecture & Tech Stack

MeadowBee is a **local-first, offline-capable React 19 PWA** backed by Firebase Authentication & Cloud Firestore and deployed on AWS Amplify with strict cache hygiene.

```mermaid
flowchart TD
    subgraph Client["📱 Client Device (Phone · Tablet · Desktop PWA)"]
        Boot["Pre-Boot Updater<br/>(/version.json vs APP_BUILD_NUMBER)"]
        UI["React 19 + TypeScript + Tailwind v4<br/>Storybook UI · Voice Bee · Tour · Sticker Studio"]
        Speech["Web Speech API<br/>Pronunciation & Bee Judge Audio"]
        Canvas["HTML5 Canvas Exporter<br/>1024px Die-Cut PNG & 300 DPI Sheet"]
        SW["Custom Workbox SW (src/sw.ts)<br/>Offline Precache + Runtime Cache"]
        Local["IndexedDB + localStorage<br/>Instant Offline Word Bank & Theme"]
    end

    subgraph Cloud["☁️ Cloud & Edge Services"]
        Amplify["AWS Amplify Hosting<br/>customHttp.yml (No-Cache HTML/SW/JSON)"]
        Auth["Firebase Auth<br/>Google Account Picker + Email/Password"]
        Firestore["Cloud Firestore<br/>Family Profiles · Mastery · Custom Lists"]
    end

    Boot -->|"Detects newer build"| SW
    Boot --> UI
    UI --> Speech
    UI --> Canvas
    UI <--> Local
    UI <-->|"Real-time sync"| Firestore
    UI -->|"Sign-in"| Auth
    Amplify -->|"Serves static bundle + /version.json"| Client
```

### Tech Stack at a Glance

| Layer | Technology | Why We Chose It |
| :--- | :--- | :--- |
| **UI & Rendering** | React `19`, TypeScript `7`, Vite `8` | Fast builds, strict type safety across mastery & scoring engines, smooth interactive animations |
| **Styling & Motion** | Tailwind CSS `v4`, `motion`, `lucide-react` | Warm Beuk Studio cream/meadow/honey palette with crisp Day & Night modes |
| **Offline & PWA** | `vite-plugin-pwa` (`injectManifest`) + `/version.json` pre-boot updater | Guaranteed offline study on iOS/Android with zero stale-cache crashes after updates |
| **Auth & Cloud Sync** | Firebase `13` (Auth + Cloud Firestore) | Seamless multi-device family sync with explicit Google Account Picker (`prompt: 'select_account'`) |
| **Sticker & Print Studio** | Browser HTML5 Canvas API | Zero-backend `1024×1024` transparent die-cut PNG & `2550×3300` US Letter sheet export |
| **Hosting & Delivery** | AWS Amplify + `customHttp.yml` | Global HTTPS CDN with immutable hashed assets and `no-store` headers on `index.html`, `sw.js`, and `version.json` |
| **Quality & Testing** | Node Test Runner (`tsx --test`), `tsc --noEmit`, Firestore Rules Checker | Fast 73+ unit test suite and automated security-rule verification |

> 📐 **Want the deep dive?** Read **[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)** for all **4 Mermaid diagrams** (System Architecture, Pre-Boot Self-Healing PWA Updater Sequence, Dual-Layer Sync & Security Rules, and Red→Green Mastery State Machine).

---

## 🚀 Quick Start

Get MeadowBee running locally in under a minute:

```bash
# 1. Clone the repository
git clone https://github.com/your-org/meadowbee.git
cd meadowbee

# 2. Install dependencies
npm install

# 3. Start the local dev server
npm run dev
```

### Helpful Scripts

| Command | What It Does |
| :--- | :--- |
| `npm run dev` | Starts Vite development server (`http://localhost:3001`) |
| `npm run build` | Compiles production bundle, custom Service Worker & `dist/version.json` |
| `npm run lint` | Runs strict TypeScript type-checking (`tsc --noEmit`) |
| `npm test` | Runs all 73+ unit tests (`tsx --test src/**/*.test.ts`) |
| `npm run check:rules` | Validates `firestore.rules` syntax and security invariants |
| `node scripts/capture-screenshots.mjs` | Regenerates all 10 desktop & mobile tour screenshots into `public/tour/` |

> 🔧 Need Firebase Auth, Firestore rules, AWS Amplify headers, or optional Merriam-Webster dictionary enrichment? Follow the complete **[Self-Hosting, Firebase & Amplify Guide](docs/SELF_HOSTING_GUIDE.md)**.

---

## 📚 Documentation Library

Everything families, teachers, and contributors need is organized right here in the repo:

| Guide | Audience | Highlights |
| :--- | :--- | :--- |
| **[🗺️ Visual Website Tour](docs/TOUR.md)** | Everyone | 7-chapter visual walkthrough of Desktop, Mobile PWA, Day & Night views |
| **[👨‍👩‍👧 Parent & Kid Help Guide](docs/PARENT_AND_KID_GUIDE.md)** | Families & Teachers | Multi-kid profiles, Parent PIN, Voice Bee vs. Phone Keyboard, Red→Green revision & CSV import |
| **[📱 PWA Install & Offline Guide](docs/PWA_OFFLINE_GUIDE.md)** | Families | Step-by-step iOS, Android & Desktop install, offline practice & automatic self-healing updates |
| **[🎨 Sticker Pack Giveaway & Print Guide](docs/STICKER_GIVEAWAY_GUIDE.md)** | Families & Classrooms | Visual catalog of all 12 stickers, Cricut/GoodNotes PNGs & 300 DPI US Letter print settings |
| **[🏗️ Architecture & Tech Stack](docs/ARCHITECTURE.md)** | Builders | 4 Mermaid diagrams, data flow, PWA cache architecture & mastery state machine |
| **[☁️ Self-Hosting, Firebase & Amplify Guide](docs/SELF_HOSTING_GUIDE.md)** | Builders | Local setup, Google Auth domains, Firestore rules, Amplify `customHttp.yml` & word scripts |
| **[🔌 MeadowBee MCP Server (`meadowbee-mcp/`)](meadowbee-mcp/README.md)** | AI & Builders | Standalone repo for Claude Connectors, ChatGPT, Cursor & Gemini CLI (12 annotated tools) |
| **[📖 Word Sources & Dictionary Workflow](docs/WORD_SOURCES.md)** | Builders | Optional Merriam-Webster API enrichment & ethical word-list sourcing |
| **[📜 Changelog](CHANGELOG.md)** | Everyone | Full history from Build #1 through Build #9 |
| **[🤝 Contributing Guide](CONTRIBUTING.md)** | Contributors | Dev workflow, testing standards, Beuk Studio design principles & family privacy guidelines |

---

<div align="center">

Made with honey, patience, and wildflowers by **Beuk Studio** 🐝🌿

*Optional dictionary definitions & pronunciations supported via Merriam-Webster's Collegiate® & Elementary Dictionaries.*

</div>
