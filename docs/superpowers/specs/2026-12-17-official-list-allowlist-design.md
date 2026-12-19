# Official word list behind a Google allow-list — design

Date: 2026-12-17 · Status: draft, awaiting V's approval

## Intent

MeadowBee is hosted on AWS Amplify, the newer "environments" product (`amplify.app`,
`aws amplifygen3`), built from the **public** GitHub repo. As of 2026-12-17 the
`production` environment is **public**: access control was switched on without an
identity provider, which leaves environments public. V wants family and friends, on their own devices and networks, to
practise with the family's official 2027 *Words of the Champions* list (4,000 words) plus the
Merriam-Webster clues — **but only people V names**. The list is copyrighted Scripps
material that must never be public; today it only exists in gitignored `data/private/`
and is bundled into local builds by `import.meta.glob`, so the Amplify site currently has
only the 90 hand-written words.

## Goals

- Signed-in Google accounts whose **verified email** is on V's allow-list get the full
  official list + MW clues, exactly as local dev shows them today.
- Everyone else (signed out, or signed in but not listed) gets the 90 hand-written words
  and an honest one-line note that the official list is invite-only.
- V adds/removes people by editing **one Firestore document in the Firebase console**.
- Removing someone takes effect the next time their app is online.
- After first load, the list works offline and doesn't re-download every visit.

## Added 2026-12-17: sign-in required, no seeded child (V)

V saw a named starter-child profile on the live site before signing in and asked why it doesn't ask
him to log in. Cause: `createDefaultLocalState()` seeds every visitor with a hard-coded
child (hard-coded id and first name) / age 8 and parent PIN `1234`, and a brand-new account's
first sign-in uploads that starter child into its cloud family (`FamilyContext.tsx:404`).

- **Sign-in gate:** nothing but a "Sign in with Google" screen until auth resolves to a
  user. No guest/preview family on the hosted site.
- **No seeded child:** a new account gets an "Add your child" step; no default name,
  no `child_myra`. Existing accounts (V's) keep their saved children untouched.
- **No default PIN:** the parent PIN is set by the parent on first sign-in; `1234` is
  never used as a fallback.
- **Remove the child's real name from code:** starter profile and the two example sentences
  (`featuredWords.ts:75`, `wordEnricher.ts:271`) use neutral names. The legacy name
  migration in `normalizeChild` only renames existing saved data and is kept, minus the
  hard-coded default name.
- Step 0 of the plan: V adds the Amplify domain to Firebase Auth → Authorized domains,
  and Google sign-in is verified on the live site before other work.
- AI Studio rules behaviour is unknown (V): ship a `npm run check:rules` (or documented
  console check) to confirm the allow-list rule is live after any AI Studio push.

## Non-goals

- No in-app admin screen (V chose console editing; can be added later without rework).
- No per-child or per-tier permissions — access is all-or-nothing per Google account.
- No change to how clues are fetched from Merriam-Webster (scripts/enrich-from-mw.ts).

## Anti-goals (failure even if it "works")

- Any build artifact, repo file, or public URL that contains the official words or MW
  clues. **No build may bundle `data/private` again** — this removes the old
  "any build must stay private" caveat.
- Showing generated/placeholder content where the official data is missing (never
  fabricate; blanks stay `blocked/needs-source`).
- Losing saved progress: word IDs must stay identical (`officialWordId(word)`).
- A friend able to edit the allow-list or the words.

## Constraints

- Firebase project: `meadowbee-533ca`, Firestore `(default)` in `nam5` (moved 2026-12-17 from the
  AI Studio project `gen-lang-client-0166956124`; fresh start, no data copied).
- Rules deploy with `npx firebase-tools deploy --only firestore:rules` (`firebase.json`, `.firebaserc`).
- V also pushes from AI Studio; `firestore.rules` in the repo must stay the single source
  of truth so an AI Studio rules deploy can't silently drop the allow-list.
- Firestore document limit 1 MiB. Data today ≈ 840 KB raw (woc 480 KB + mw 356 KB with
  945/4,000 clue results); projected ≈ 2 MB when clues are complete.
- Existing rules are default-deny with owner-only `/users/{uid}/…`; keep that intact.
- Kids don't sign in themselves; the parent Google account on the device is what's checked.

## Approaches considered

1. **Firestore, words split across a few documents** — *chosen (V, 2026-12-17).* Rules
   gate reads on the allow-list; ~4–8 reads per first load; one service, rules already
   exist.
2. Single JSON in Firebase Storage gated by cross-service rules — one download, but adds
   a second service/rules file and Storage may not be enabled on the AI Studio project.
3. Encrypted list shipped in the bundle, key in Firestore — rejected: puts ciphertext of
   the copyrighted list in the public repo and a leaked key can't be revoked.

Allow-list management: **Firebase console list** (V, 2026-12-17), not an in-app panel.

## Design

### Data layout (Firestore, named database)

- `access/officialList` — `{ emails: string[] }`, lowercase. Edited by V in the console.
- `officialLists/{year}` — metadata: `{ year, version, entryCount, chunkCount,
  mwFetchedSummary, uploadedAt }`. `version` = content hash, used for cache invalidation.
- `officialLists/{year}/chunks/{n}` — `{ index, entries: [...] }`, each well under 1 MiB
  (target ≤ 700 KB serialized; split by size, not by tier).

Entries are stored **already merged** (WotC entry + MW clue fields + `clueSource`), i.e.
the output of `buildOfficialEntries` + `applyMwClues`, so the app does no MW logic.

### Security rules (added to `firestore.rules`)

- `canReadOfficialList()` = signed in **and** `email_verified` **and**
  `request.auth.token.email.lower()` is in `get(access/officialList).data.emails`.
- `officialLists/{year}` and `officialLists/{year}/chunks/{n}`: `get, list` if
  `canReadOfficialList()`; `write: if false`.
- `access/officialList`: `read, write: if false` (clients never read the list itself —
  `get()` inside rules still works).
- Writes happen only via the Admin SDK (bypasses rules) from V's laptop.

### Upload script — `scripts/upload-official-list.ts` (`npm run words:upload`)

- Reads `data/private/woc-<year>.json` + `mw-<year>.json`, builds merged entries with the
  existing pure functions, chunks by size, computes `version`, writes metadata + chunks in
  a batch, deletes stale chunks beyond the new `chunkCount`.
- `--dry-run` prints counts/sizes only. Never prints word content.
- Auth: Firebase Admin SDK with a **service-account key** V downloads from the console,
  kept at a gitignored path (e.g. `data/private/firebase-admin.json`) and referenced via
  `.env` (`FIREBASE_ADMIN_KEY_PATH`). Never printed, never committed.

### App loading

- **Remove** `import.meta.glob` of `data/private` from `officialList.ts`; the bundle
  carries no official data in any mode (dev included).
- New `src/data/officialListRemote.ts`: after auth resolves, read
  `officialLists/{year}`; on success read chunks, assemble entries.
  - `permission-denied` → not allow-listed: clear any cached copy, stay on 90 words.
  - Offline/network error → use cached copy if present (keyed by uid + version).
  - Signed out → clear nothing, use 90 words (cache belongs to the last uid; it's only
    used again for that uid).
- Cache: IndexedDB (data is MBs; localStorage's ~5 MB cap is too tight). Metadata doc is
  re-read on every online start (1 read) to pick up `version` changes and revocation.
- **Seam, not rewrite:** `wordBank.ts` keeps its exports, but they're rebuilt by an
  `installOfficialList(entries | null)` function (reusing `mergeWordSources`), and a small
  React context/`useWordBank()` hook exposes a version number so consumers re-render.
  Seven consumer files (App, DailyMeadowView, MiniGamesHubView, ParentHubView,
  WordBankView, stagesAndGifts, memoryTricks) switch from module constants to the hook /
  getters. `stagesAndGifts` derives its pools lazily instead of at import.

### UI copy

- Not listed: Parent Hub + Word Bank show "The official 2027 list is invite-only. Ask the
  family admin to add <email>." (email shown so they can send it to V.)
- Loading: existing views show the 90 words; a subtle "Loading official list…" line until
  it arrives — no blocking spinner over a kid's game.

## Decided by V

- Hosting: Amplify **Pro** plan (V upgraded 2026-12-17, $20/mo) for OIDC access control.
  Audience: family + friends, any network.
- Gates: **no shared password** (dropped). Two gates, both Google:
  1. **Site gate — Amplify access control with Google as OIDC provider** on the
     `production` environment, rule `user-claims` with one `email equals <address>`
     condition per person (max 25, OR-combined, case-sensitive). Issuer
     `https://accounts.google.com`; Google OAuth "Web application" client with redirect
     URI `https://auth.amplify.app/callback`. Google is not named in AWS's docs as a
     tested provider — its discovery doc does publish `email`, `email_verified` and PKCE
     S256, so it should work, but this is unverified until tried.
  2. **Data gate — Firestore allow-list** (below). Still required: Firestore is reachable
     directly with the public web config, whatever the site gate does.
  Cost V accepted: two lists to keep in sync (Amplify rule + `access/officialList`), and
  two Google sign-ins per device (site gate, then in-app Firebase).
- **Portability (V, 2026-12-17):** Amplify is paid from AWS credits; V may move to
  Hetzner or elsewhere in a couple of months. So nothing in the app may depend on
  Amplify: the in-app sign-in requirement and the Firestore allow-list carry the protection
  and move unchanged. Only the site gate is Amplify-specific; its replacement elsewhere is
  a Google-OIDC proxy (e.g. `oauth2-proxy` or Caddy) reusing the same Google OAuth client
  and email list. No Amplify backend features, env vars or build hooks beyond a plain
  static build.
- Site-gate unknowns to test: installed PWA/offline behaviour (gated responses are
  `Cache-Control: private, no-store`); `disable` makes the environment public instantly
  with no confirmation — never run it without V's OK.
- Allow-list lives in the Firebase console. Storage: Firestore split across documents.

## My calls (correct any)

- Service-account key for uploads (no CLI on the laptop; simplest auth that bypasses rules).
- Email allow-list by verified email, lowercased (UIDs would be safer against email
  reuse but V can't know a friend's UID before they sign in).
- IndexedDB cache with revoke-on-permission-denied.
- Removing the `data/private` glob from the app entirely, including local dev.

- **Progress safety during loading** (builder check Q2): word-list resolution has four
  terminal states — `loaded`, `not-listed`, `offline-no-cache`, `signed-out`. Practice
  views (daily list, stages, mini-games) **wait for a terminal state** before building a
  daily list or stage pool, so no completion/stage write is ever made against a
  90-word stand-in while an allow-listed user's list is still loading. In the non-loaded
  states, progress rows for `woc_` IDs are kept untouched in Firestore and shown in
  Parent Hub as "official word — list not loaded", never deleted or recounted.
- **Year** (Q5): `OFFICIAL_LIST_YEAR = 2027` constant; one year installed at a time.
  `officialWordId` is year-independent, so progress carries over when 2028 replaces it.
  Rules grant `get` only (no `list` needed).
- **Upload auth fallback** (Q4): if the project's org policy blocks service-account key
  creation, fall back to a dev-only upload page run locally, signed in as V, with a rules
  clause allowing writes to `officialLists/**` only for V's verified email.
- **Rules deploy**: `npx firebase-tools deploy --only firestore:rules` targeting the named
  database (no global install), or console paste if CLI login is refused.

## Left to the builder

- Exact chunk size target and IndexedDB wrapper (hand-rolled vs `idb-keyval`).
- Rules test approach (Firestore emulator via `@firebase/rules-unit-testing` if Java is
  usable on the Legion; otherwise documented manual checks in the console Rules Playground).
- Wording of loading/not-listed copy beyond the intent above.
