<div align="center">

# 🐝 MeadowBee MCP Server

### Connect **Claude**, **ChatGPT**, **Cursor**, **VS Code** & **Gemini CLI** to MeadowBee — the sunlit storybook spelling bee sanctuary by **Beuk Studio**

[![Live App](https://img.shields.io/badge/MeadowBee_App-meadowbee.amplify.app-2A7D4F?style=for-the-badge)](https://meadowbee.amplify.app/)
[![Free Sticker Pack](https://img.shields.io/badge/Free_12--Sticker_Pack-Claim_Free-D95B43?style=for-the-badge)](https://meadowbee.amplify.app/?stickers=free)
[![MCP Spec](https://img.shields.io/badge/MCP-Streamable_HTTP_%2B_stdio-1F6899?style=for-the-badge)](docs/PUBLISHING_GUIDE.md)

</div>

---

## ✨ What This MCP Server Enables

Turn any MCP-compatible AI assistant into a **warm, no-spoiler MeadowBee Spelling Bee Judge** and **Parent Helper** with **13 curated, strictly annotated tools**, **3 guided prompts**, and **3 read-only resources**:

- **Works Immediately Out of the Box (0 Credentials Needed)**:
  - Daily deterministic **Word of the Day** with pronunciation, origin, word history & memory trick
  - **Bulletproof No-Spoiler Spelling Bee Quizzes** across One Bee, Two Bee & Three Bee tiers — target spellings stay sealed server-side behind `quizId` (with masked clues) so the AI literally cannot leak the answer before grading
  - **Letter-by-Letter Spelling Grader** with encouraging feedback & personalized Memory Tricks (grades by `quizId` + `roundNumber` or explicit `targetWord`)
  - **Printable Study & Quiz Sheet Generator** (intentionally capped at **100 words** to keep printable Markdown sheets and LLM context concise)
  - **Free 12-Sticker Pack Catalog** with direct transparent PNG & 300 DPI US Letter print links
- **Optional Parent-Linked Family Sync (Cloud Firestore)**:
  - View Kid Accounts, streaks, Spendable vs. Lifetime Rank Points & Meadow Ranks
  - Spot missed (**Red**) revision words so the AI coaches your child on the exact words they need
  - **Red Word Drill (Read-Only Practice)**: a no-spoiler quiz built only from the words your child keeps missing, scheduled with spaced repetition (`0 / 1 / 3 / 7` days as their streak grows). MCP drills are strictly **read-only practice** — grading in chat does not mutate Firestore streaks (practice inside the MeadowBee app to advance streaks and turn Red words Green)
  - Create & push weekly school spelling lists (**up to 1,000 words**, matching MeadowBee's Firestore limit) straight into the MeadowBee app, with automatic normalization and `dryRun` preview
  - Manage real-world **Family Wishes** and award celebratory bonus points after verbal quizzes (with server-side daily caps and idempotency keys)

---

## 💬 Example Prompts

Copy and paste any of these into Claude, ChatGPT, Cursor, or Gemini CLI once connected:

- **No-Spoiler Spelling Bee Quiz (Public):**
  > *"Run a 5-word Two Bee quiz with no spoilers and grade my answers one by one."*
- **Word of the Day Challenge (Public):**
  > *"What's today's MeadowBee Word of the Day? Give me the clues first without spoiling the word so I can try spelling it."*
- **Red Word Coaching + Printable Sheet (Family Sync):**
  > *"Check what Red words Maya needs to practice, run a quick spaced-repetition drill, and make a printable study sheet for her."*
- **Homework Notes to App List (Family Sync — Parent):**
  > *"Turn these classroom notes into a custom Week 14 spelling list for Leo, preview the cleaned list first, and sync it to MeadowBee once I confirm."*

---

## 🚀 Connect in 60 Seconds (100% Free & Non-Commercial)

### 1. Claude Desktop — One-Click `.mcpb` Extension (Easiest!)
Build or download `meadowbee-mcp-v1.1.1.mcpb` from Releases and double-click to install in Claude Desktop:
```bash
npm run pack:mcpb
# Outputs release/meadowbee-mcp-v1.1.1.mcpb (leave optional Firebase fields blank for instant public mode!)
```

Or configure manually in `claude_desktop_config.json`:
```json
{
  "mcpServers": {
    "meadowbee": {
      "command": "npx",
      "args": ["-y", "meadowbee-mcp"]
    }
  }
}
```

### 2. Claude Code CLI
```bash
claude mcp add meadowbee -- npx -y meadowbee-mcp
```

### 3. Claude Web / Mobile Connectors (`claude.ai`) — Free Google Cloud Run Public Mode
Deploy in one command to Google Cloud Run's scale-to-zero free tier (`MCP_PUBLIC_ONLY=true` exposes strictly the 6 zero-login read-only tools + `/privacy` + `/icon.png`):
```bash
./scripts/deploy-cloud-run.sh <YOUR_GCP_PROJECT_ID> us-central1 meadowbee-mcp
```
Then follow the ready-to-paste submission form in **[`docs/CLAUDE_SUBMISSION_PACK.md`](docs/CLAUDE_SUBMISSION_PACK.md)**!

### 4. Cursor / VS Code (`.cursor/mcp.json` or `.vscode/mcp.json`)
```json
{
  "mcpServers": {
    "meadowbee": {
      "command": "npx",
      "args": ["-y", "meadowbee-mcp"]
    }
  }
}
```

### 5. Gemini CLI (`~/.gemini/settings.json`)
```json
{
  "mcpServers": {
    "meadowbee": {
      "command": "npx",
      "args": ["-y", "meadowbee-mcp"]
    }
  }
}
```

---

## 🧰 Curated 13-Tool Catalog (Anthropic Directory Compliant)

Every tool includes `title` and strict behavioral annotations (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`).

| Tool Name | Access | Behavior | Description |
| :--- | :--- | :--- | :--- |
| `meadowbee_get_word_of_the_day` | Public | Read-only | Deterministic daily Word of the Day with masked quiz clues, `quizId`, and `answer_do_not_reveal_until_graded` in quiz mode |
| `meadowbee_start_spelling_quiz` | Public | Read-only | Generates 1–20 no-spoiler spelling bee words by tier or topic; hides answers server-side behind `quizId` by default |
| `meadowbee_check_spelling` | Public | Read-only | Grades spelling attempts by `quizId` + `roundNumber` or `targetWord` with letter-by-letter diff & Memory Trick |
| `meadowbee_get_word_clues` | Public | Read-only | Looks up pronunciation, syllables, origin, word history & coaching tips |
| `meadowbee_generate_study_sheet` | Public | Read-only | Generates a printable kid study sheet or parent masked quiz sheet (up to 100 words for concise LLM/print output) |
| `meadowbee_get_sticker_pack` | Public | Read-only | Lists all 12 free MeadowBee character & meadow die-cut stickers |
| `meadowbee_get_family_summary` | Family Sync | Read-only | Lists kid accounts, streaks, Meadow Ranks & Spendable vs. Lifetime Points |
| `meadowbee_get_kid_progress` | Family Sync | Read-only | Lists a child's mastery totals and missed (**Red**) revision words |
| `meadowbee_start_red_word_drill` | Family Sync | Read-only | Read-only no-spoiler quiz round from a child's **Red** words, scheduled with `0/1/3/7`-day spaced repetition |
| `meadowbee_create_custom_word_list` | Family Sync | Write (Parent) | Normalizes, deduplicates, previews (`dryRun`), and syncs a new custom school list (**up to 1,000 words**) without overwriting existing lists |
| `meadowbee_list_family_wishes` | Family Sync | Read-only | Lists active Family Wishes and pending kid redemption claims |
| `meadowbee_manage_family_wish` | Family Sync | Write (Parent) | Creates a new Family Wish or approves/refunds a pending claim |
| `meadowbee_award_bonus_points` | Family Sync | Write (Parent) | Awards celebratory bonus points (5–500 pts) with a 500 pts/child/day cap and optional `idempotencyKey` |

### 🧭 3 Guided Prompts

| Prompt Name | Availability | Description |
| :--- | :--- | :--- |
| `run_spelling_bee_round` | Public & Family Sync | Hosts a warm, no-spoiler 5-word MeadowBee Spelling Bee round as Zinnia Bee using server-side `quizId` grading (args: `tier?`, `childName?`) |
| `create_school_list_from_notes` | Public & Family Sync | Extracts and cleans words from homework emails or classroom notes into a printable study sheet (up to 100 words) or synced custom list (up to 1,000 words, args: `notes`) |
| `weekly_parent_report` | Family Sync | Summarizes every child's streaks, Spendable vs. Lifetime Points, missed Red words, and pending Family Wishes |

### 📚 3 Read-Only Resources

| Resource URI | Availability | Description |
| :--- | :--- | :--- |
| `meadowbee://curriculum/overview` | Public & Family Sync | JSON summary of MeadowBee's 210 public curated words (70 per Bee Tier) and official links |
| `meadowbee://stickers/catalog` | Public & Family Sync | Complete JSON catalog of all 12 free die-cut MeadowBee stickers, mottos, and download/print links |
| `meadowbee://app/links` | Public & Family Sync | Official URLs for the MeadowBee web app, interactive 7-chapter tour, and Free 12-Sticker Pack |

---

## 🛡️ No-Spoiler Design, Red Word Practice & Parent-Only Write Guardrails

- **Bulletproof No-Spoiler Quizzes (`quizId` Vault):** `meadowbee_start_spelling_quiz` (and curated items in `meadowbee_start_red_word_drill`) default to `hideAnswers: true`, keeping target spellings sealed server-side behind a stateless `quizId` so the AI literally never sees the answer until it calls `meadowbee_check_spelling({ quizId, roundNumber, attempt })`. Whenever a spelling must be included (such as `meadowbee_get_word_of_the_day` in `quizMode: true`, `hideAnswers: false`, or custom family-added Red words with `clueSource: "none"`), it is placed under `answer_do_not_reveal_until_graded` rather than a plain `word` field.
- **Read-Only Red Word Drills:** `meadowbee_start_red_word_drill` and `meadowbee_check_spelling` are **read-only practice tools**. They read a child's Red words and spaced-repetition streak (`0 → 1 → 3 → 7` days) from Firestore without writing back to `wordProgress`. To advance spaced-repetition streaks and flip Red words back to Green, complete the revision round in the [MeadowBee app](https://meadowbee.amplify.app/) (or celebrate a verbal chat drill with `meadowbee_award_bonus_points`).
- **Custom Word List Normalization & Preview:** `meadowbee_create_custom_word_list` accepts up to **1,000 words** (matching MeadowBee's Firestore rules & blueprint; `meadowbee_generate_study_sheet` remains capped at **100 words** for printable/LLM context clarity). Before saving, it automatically strips leading list markers (`1.`, `-`, `•`) and outer punctuation, rejects empty or non-word strings, and deduplicates case-insensitively. Each sync creates a brand-new list ID (never overwriting existing lists) and returns an `openInAppUrl` link; pass `dryRun: true` to inspect the cleaned list before writing.
- **Bonus Point Caps & Idempotency:** `meadowbee_award_bonus_points` accepts 5–500 points per call, enforces a server-side per-child daily cap (**500 pts/UTC day** by default, configurable via `MEADOWBEE_DAILY_BONUS_CAP`), and accepts an optional `idempotencyKey` (24-hour deduplication including concurrent retries) so a chatty or looping LLM cannot accidentally award 500 points multiple times in a session.
- **⚠️ Parent-Only Safety Note:** The three Family Sync write tools (`meadowbee_create_custom_word_list`, `meadowbee_manage_family_wish`, `meadowbee_award_bonus_points`) are strictly intended for **parent-authenticated** clients and carry `readOnlyHint: false` so compliant MCP clients require user approval before executing them. Do **not** expose Family Sync credentials on a child's unsupervised chat session without client confirmation prompts enabled—for kid-facing sessions, leave Firebase credentials blank or deploy with `MCP_PUBLIC_ONLY=true` to expose only the 6 read-only public tools.

---

## 🛠️ Local Development & Testing

```bash
npm install
npm run lint      # Strict TypeScript check
npm test          # Runs spelling core + MCP protocol + Streamable HTTP + Family Sync tests
npm run build     # Builds dist/cli.js

# Run locally on stdio
npm run dev:stdio

# Run locally on Streamable HTTP (http://localhost:3333/mcp)
npm run dev:http
```

---

## 📦 Self-Hosting, npm Releases & Directory Submissions

Want to self-host on Cloud Run, publish a new npm release, or submit updates to the Official MCP Registry, Anthropic's Claude Connectors Directory, and ChatGPT? Follow the complete step-by-step checklist in **[`docs/PUBLISHING_GUIDE.md`](docs/PUBLISHING_GUIDE.md)** (and **[`docs/CLAUDE_SUBMISSION_PACK.md`](docs/CLAUDE_SUBMISSION_PACK.md)** for `claude.ai`).

---

<div align="center">

Made with honey and wildflowers by **Beuk Studio** 🐝 · [Privacy Policy](PRIVACY.md) · [MIT License](LICENSE)

</div>
