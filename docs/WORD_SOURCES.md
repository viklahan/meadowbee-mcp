# MeadowBee word sources

## Current state (2026-12-16)

| What | Count | Status |
|---|---|---|
| **Official 2027 Words of the Champions** (`data/private/woc-2027.json`, gitignored) | 4,000 (1,000 / 2,000 / 1,000) | Served from Firestore to invited accounts only (see below). Spellings, tiers and printed alternate spellings only; definitions, word histories, examples and pronunciations come from Merriam-Webster once `npm run words:mw` has fetched them (see below); until then they are **blank and labelled "not loaded yet"**. |
| Curated entries (`src/data/featuredWords.ts`) | 90 → 75 extras | 15 are also official words: they keep their id and hand-written clues but take the official tier. Clues are **not yet checked against Merriam-Webster**. |
| Generated entries (`wordEnricher.ts` templates) | 3,910 | **Hidden** (`INCLUDE_GENERATED_WORDS = false`). Placeholder content; never used for official words. |

The list is **never bundled**. After sign-in the app reads it from Firestore
(`officialLists/2027` + `chunks/{n}`), which `firestore.rules` opens only to verified accounts
listed in `access/officialList`, and keeps a copy on the device (IndexedDB). Not invited →
the 90 hand-written words plus an "invite-only" note showing the email to add.

### Loading the official list

1. Put the Scripps "words only" PDF at `data/private/woc-2027.pdf`.
2. `pip install pymupdf`, then from `data/private/`: `python -P ../../scripts/parse-woc.py woc-2027.pdf woc-2027.json`
3. `npm test` — `officialList.test.ts` asserts exactly 4,000 unique words, 1,000 / 2,000 / 1,000, Firestore-safe ids.
4. `npm run words:upload -- --dry-run`, then `npm run words:upload` (needs `npx firebase-tools login` as the
   project owner; pass `--account <owner email>` or set `FIREBASE_ADMIN_ACCOUNT` in `.env`). One atomic
   commit; the version hash makes devices re-download. Ids are `woc_<letters>` with no year, so progress
   carries over to next year's list.

### Inviting someone

Add their email (one per line) to gitignored `data/private/allow-list.txt`, then
`npm run words:upload -- --allow-list-only`. They sign out and back in. Removing an address revokes
access on their next start and wipes that device's copy. `npm run check:rules` confirms the list
is still unreadable without sign-in (run it after any AI Studio push).

Validated 2026-12-16 two ways (PyMuPDF line boxes vs pdftotext layout split): both 4,000, zero
mismatches; 58 "OR" alternates + 1 slash pair = 59 alternates in the JSON.

**Quirks printed in the 2027 PDF, kept verbatim (not corrected):** `bolivar (need to add)`,
`criticized OR criticized*` (identical variant), and "page XX" placeholders — the file looks like
a near-final draft. Both entries carry a `sourceNote`.

### Grading

`src/utils/spelling.ts` grades on letters only: accents folded (château → chateau), case,
spaces, hyphens and apostrophes dropped, and any printed alternate accepted. Whether real
bees require spoken hyphens/spaces/accents was **not verified** — tighten here if needed.

## Where the real words come from

| Source | What it gives you | Access |
|---|---|---|
| **School Spelling Bee Study List** (Scripps) | 450 words, part of Words of the Champions; the usual list for classroom and school bees | Parent account on spellingbee.com, or the Word Club app |
| **Words of the Champions** (Scripps) | 4,000 words in One/Two/Three Bee levels; the official Round 1–2 source for the 2026 national contest | Enrolled schools (from Aug 19, 2025), Amazon purchase, or the Word Club app |
| **Word Club app** (Scripps, free) | All 4,000 WotC words + the 450 school words, with audio by official pronouncer Dr. Jacques Bailly | App Store / Google Play |
| **Merriam-Webster Dictionary API** | Definition, part of speech (`fl`), pronunciation (`hwi.prs`, audio file name), etymology (`et`) | Free key at dictionaryapi.com: non-commercial use, 1,000 queries/day, up to two reference APIs |

All Words of the Champions words are in Merriam-Webster Unabridged, the Bee's official dictionary.

**The child's school (V, 2026-12-17):** the school handed out the 2027 Words of the Champions
words-only PDF — byte-identical to `data/private/woc-2027.pdf`, so the app has exactly the
school's list. The speller is in Grade 4. One/Two/Three Bee are *difficulty* levels, not grades.
Scripps: the 450-word **School Spelling Bee Study List** (nested in WotC) is "divided into
grade levels 1-8", and spellers "often start with the grade level that corresponds with
their own" (WotC FAQ). This PDF does **not** mark those words ("study list can be found on
page XX"), so MeadowBee cannot tell which words are Grade 4. Which levels a Grade 4 speller
is tested on is the school's call — ask the teacher.

## Copyright caution

The Scripps lists are copyrighted (© The E.W. Scripps Company). This repo is **public**:
the PDF and JSON live in gitignored `data/private/` and must never be committed. Builds don't
include the list (no `data/private` import anywhere in `src/`); it reaches invited accounts only
through Firestore.

## Definitions: Merriam-Webster fill (built 2026-12-17)

```
npm run words:mw                     # up to 900 requests per key, resumes where it stopped
npm run words:mw -- --tier one_bee   # one tier first
npm run words:mw -- --offline        # rebuild the output from the cache, no requests
```

- **Keys** (`.env`, see `.env.example`): `MERRIAM_ELEMENTARY_KEY` (Elementary Dictionary,
  `sd2`, Grades 3–5) and `MERRIAM_SCHOOL_KEY` (School Dictionary, `sd4`, Grades 9–11). Each
  key works for one dictionary only and has its own 1,000/day quota. Keys are read by the
  Node script only; they never reach the browser.
- **Elementary first** (V, 2026-12-17: The speller is in Grade 4). Every word asks Elementary
  first; School is the fallback when Elementary has no usable entry. A word whose Elementary
  lookup hasn't happened yet shows its School clue and is upgraded on a later run.
  Trial on 20 One Bee words: Elementary had 15 (`adjacent`: "next to or near something"
  vs School's "not distant"). Grade levels from the dictionaryapi.com product pages.
- **Cache:** every response is saved raw to `data/private/mw-cache/<sd4|sd2>/<word>.json`;
  re-runs never spend quota on a word twice. Key/quota errors are not cached, and the run
  stops for that dictionary.
- **Output:** `data/private/mw-<year>.json` (gitignored: MW content is not committed),
  merged into the official words by `npm run words:upload` (`applyMwClues` in `officialList.ts`); re-run the upload after a `words:mw` run.
- **Rules** (`src/data/mwClues.ts`, tested): only fields MW returns are filled. Etymology goes to
  "History of the Word". Entries MW flags offensive are skipped. A pronunciation fragment
  (`-ˈlish-nəst`) is dropped. An example is used only if it contains the exact word, so quiz
  mode can hide it.
- **Related forms (strict, V 2026-12-17):** only **inflections** borrow the base word's entry:
  plurals and -ed/-ing forms (`abashed` → `abash`, `alveoli` → `alveolus`, listed by MW or
  regular). They keep definition and history, the study view says "entry for “abash”", and
  part of speech, pronunciation, syllables and example stay blank. A **derived word** MW only
  lists under another entry (`adulation` under `adulate`, `anatomical` under `anatomy`) is
  `blocked` as `derived-form-only`: the base word's definition describes a different word.
  In the first 900 Two Bee words this blocked 57 and kept 25.
- **No entry in either dictionary** → `blocked` (needs-source), fields stay blank, the UI says
  so. MW's spelling suggestions are kept in the output for review but never used as clues.
- **Syllables** are MW's headword division points (`ac·cept·ance`): end-of-line breaks,
  which mostly but not always match spoken syllables.
- **Attribution:** filled words show "Clues from Merriam-Webster's … Dictionary" with a link
  (study view only: the headword would give the spelling away in quiz mode).

First trial (2026-12-17, first 25 One Bee words): 23 filled (2 via a related form), 2
blocked (`adnate`, `adsum`, in neither dictionary). Examples are sparse: 4 of 23.

## Sources

- [Scripps: What is Words of the Champions?](https://spellingbee.com/faq/what-words-champions)
- [Scripps study resources](https://spellingbee.com/resources)
- [2026 Spelling Bee Official Rules (PDF)](https://spellingbee.com/sites/default/files/inline-files/SCRIPPS--2026%20SPELLING%20BEE%20OFFICIAL%20RULES_FINAL.pdf)
- [Word Club app (App Store)](https://apps.apple.com/app/id1479862742)
- [Scripps Word Club launch announcement](https://ir.scripps.com/news-releases/news-release-details/scripps-national-spelling-bee-launches-word-club-app)
- [Merriam-Webster API FAQ](https://dictionaryapi.com/info/frequently-asked-questions)
- [Merriam-Webster API terms](https://dictionaryapi.com/info/terms-of-service)
- [Merriam-Webster JSON format docs](https://dictionaryapi.com/products/json)
