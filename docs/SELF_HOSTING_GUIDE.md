<div align="center">

# ☁️ MeadowBee — Self-Hosting, Firebase & AWS Amplify Guide

### Run MeadowBee locally, configure Firebase Auth & Firestore rules, and deploy your own PWA on AWS Amplify

[![Architecture Guide](https://img.shields.io/badge/Architecture_Guide-1F6899?style=for-the-badge)](ARCHITECTURE.md)
[![Back to README](https://img.shields.io/badge/Back_to_README-2A7D4F?style=for-the-badge)](../README.md)

</div>

---

## 1. Prerequisites & Local Development

- **Node.js `20+`** (with `npm`)
- A **Firebase project** (free Spark plan is plenty for family or school use)
- *(Optional)* An **AWS Amplify**, Vercel, Cloudflare Pages, or Netlify account for HTTPS PWA hosting

```bash
# Clone & install
git clone https://github.com/your-org/meadowbee.git
cd meadowbee
npm install

# Run local dev server (http://localhost:3001)
npm run dev

# Run type-check + 73+ unit tests + Firestore rules verifier
npm run lint
npm test
npm run check:rules
```

---

## 2. Firebase Setup (Authentication & Cloud Firestore)

MeadowBee stores family profiles, kid progress, custom word lists, and wishes inside Cloud Firestore scoped strictly to `request.auth.uid`.

### A. Create Your Firebase Web App Config
1. Open the [Firebase Console](https://console.firebase.google.com/) and create a project.
2. Enable **Authentication → Sign-in method**:
   - Enable **Google** (required for the Google Account Picker sign-in flow)
   - *(Optional)* Enable **Email/Password**
3. Enable **Cloud Firestore** in Production mode.
4. Register a **Web App** and place your public client configuration in `firebase-applet-config.json` (or your `.env` Vite variables if customizing `src/firebase.ts`).

### B. Authorize Your Hosting Domains (Fixes `auth/unauthorized-domain`)
> ⚠️ **Important:** Whenever you deploy MeadowBee to a new URL (for example, `https://your-app.amplifyapp.com`, a custom domain, or a preview branch), Firebase Auth will block Google popups with `auth/unauthorized-domain` until you whitelist that hostname.

1. In Firebase Console, go to **Authentication → Settings → Authorized domains**.
2. Click **Add domain** and add:
   - `localhost` (enabled by default for local dev)
   - Your production domain (e.g., `meadowbee.amplify.app` or `spelling.yourdomain.org`)
   - Any branch preview domains you test on

### C. Deploy Security Rules
MeadowBee includes strict family-scoped rules in `firestore.rules`. Always validate and deploy them:

```bash
# Verify rules locally with our built-in checker
npm run check:rules

# Deploy rules using Firebase CLI
firebase deploy --only firestore:rules
```

---

## 3. Deploying on AWS Amplify (Recommended)

MeadowBee ships with a production-ready **`customHttp.yml`** tuned specifically for zero-stale-cache PWA updates on AWS Amplify:

```yaml
# Key behavior enforced by customHttp.yml:
# - index.html, /, /version.json, /sw.js, /manifest.webmanifest -> Cache-Control: no-cache, no-store, must-revalidate
# - /assets/* (content-hashed bundles) -> Cache-Control: public, max-age=31536000, immutable
```

### Amplify Build Settings (`amplify.yml`)
1. Connect your GitHub repository in the **AWS Amplify Console**.
2. Use the standard Vite build specification:
   - **Build command:** `npm run build`
   - **Output directory:** `dist`
3. Add an **SPA Rewrite Rule** in **Hosting → Rewrites and redirects**:
   - Source: `</^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp|webmanifest)$)([^.]+$)/>`
   - Target: `/index.html`
   - Type: `200 (Rewrite)`
4. Confirm **`customHttp.yml`** is present in the repository root so Amplify applies the `no-store` cache headers to `/version.json` and `/sw.js`.

### Shipping a New Release (Updating Installed PWAs)
Whenever you ship a new release to families:
1. Increment `APP_BUILD_NUMBER` in `src/buildVersion.ts` (e.g., `9 → 10`).
2. Run `npm run lint && npm test && npm run build`.
3. Push to your Amplify branch. Vite automatically writes `dist/version.json` with the new build number, and every installed iOS/Android/Desktop PWA will cleanly self-update on its very next launch!

---

## 4. Optional: Merriam-Webster Dictionary Enrichment

If you maintain custom curriculum word lists and want rich definitions, parts of speech, and etymology notes locally, MeadowBee includes optional CLI scripts (`npm run words:mw` and `npm run words:upload`).

- Never commit private API keys—store `MW_API_KEY` only in your local `.env` file (see `.env.example`).
- Never commit copyrighted third-party spelling bee lists to public repositories.
- For complete instructions and attribution guidelines, see **[`docs/WORD_SOURCES.md`](WORD_SOURCES.md)**.

---

## 5. Regenerating Tour & README Screenshots

If you restyle a view or add a new feature, you can regenerate all 10 Retina desktop (`1440×900`) and mobile (`390×844`) screenshots using our zero-private-data demo script:

```bash
# 1. Start the local Vite dev server (demo mode only activates in import.meta.env.DEV)
npm run dev

# 2. In a second terminal, capture all 10 spotless demo screenshots into public/tour/
node scripts/capture-screenshots.mjs
```

The capture script uses an isolated **DEV-only** demo state (**Clover** & **Sunny**) that is automatically tree-shaken out of production builds (`npm run build`) and never reads or writes your real Firestore database.

---

<div align="center">

[**Read the Contributing Guide →**](../CONTRIBUTING.md)

</div>
