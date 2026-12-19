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
  - **No-Spoiler Spelling Bee Quizzes** across One Bee, Two Bee & Three Bee tiers (masked sentences prevent accidental spelling leaks!)
  - **Letter-by-Letter Spelling Grader** with encouraging feedback & personalized Memory Tricks
  - **Printable Study & Quiz Sheet Generator** (up to 100 words)
  - **Free 12-Sticker Pack Catalog** with direct transparent PNG & 300 DPI US Letter print links
- **Optional Parent-Linked Family Sync (Cloud Firestore)**:
  - View Kid Accounts, streaks, Spendable vs. Lifetime Rank Points & Meadow Ranks
  - Spot missed (**Red**) revision words so the AI coaches your child on the exact words they need
  - **Red Word Drill**: a no-spoiler quiz built only from the words your child keeps missing, with spaced repetition (due now, then after 1, 3 and 7 days as their streak grows)
  - Create & push weekly school spelling lists (up to 100 words) straight into the MeadowBee app
  - Manage real-world **Family Wishes** and award celebratory bonus points after verbal quizzes

---

## 🚀 Connect in 60 Seconds (100% Free & Non-Commercial)

### 1. Claude Desktop — One-Click `.mcpb` Extension (Easiest!)
Build or download `meadowbee-mcp-v1.1.0.mcpb` from Releases and double-click to install in Claude Desktop:
```bash
npm run pack:mcpb
# Outputs release/meadowbee-mcp-v1.1.0.mcpb (leave optional Firebase fields blank for instant public mode!)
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

## 🧰 Curated 12-Tool Catalog (Anthropic Directory Compliant)

Every tool includes `title` and strict behavioral annotations (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`).

| Tool Name | Access | Behavior | Description |
| :--- | :--- | :--- | :--- |
| `meadowbee_get_word_of_the_day` | Public | Read-only | Deterministic daily Word of the Day with masked quiz clues & Memory Trick |
| `meadowbee_start_spelling_quiz` | Public | Read-only | Generates 1–20 no-spoiler spelling bee words by tier or topic |
| `meadowbee_check_spelling` | Public | Read-only | Grades spelling attempts with letter-by-letter diff & Memory Trick |
| `meadowbee_get_word_clues` | Public | Read-only | Looks up pronunciation, syllables, origin, word history & coaching tips |
| `meadowbee_generate_study_sheet` | Public | Read-only | Generates a printable kid study sheet or parent masked quiz sheet |
| `meadowbee_get_sticker_pack` | Public | Read-only | Lists all 12 free MeadowBee character & meadow die-cut stickers |
| `meadowbee_get_family_summary` | Family Sync | Read-only | Lists kid accounts, streaks, Meadow Ranks & Spendable vs. Lifetime Points |
| `meadowbee_get_kid_progress` | Family Sync | Read-only | Lists a child's mastery totals and missed (**Red**) revision words |
| `meadowbee_start_red_word_drill` | Family Sync | Read-only | No-spoiler quiz round from a child's **Red** words, scheduled with spaced repetition |
| `meadowbee_create_custom_word_list` | Family Sync | Write | Creates & syncs a custom school list (up to 100 words) to MeadowBee |
| `meadowbee_list_family_wishes` | Family Sync | Read-only | Lists active Family Wishes and pending kid redemption claims |
| `meadowbee_manage_family_wish` | Family Sync | Write | Creates a new Family Wish or approves/refunds a pending claim |
| `meadowbee_award_bonus_points` | Family Sync | Write | Awards celebratory bonus points (5–500 pts) to a child's account |

---

## 🛠️ Local Development & Testing

```bash
npm install
npm run lint      # Strict TypeScript check
npm test          # Runs spelling core + MCP protocol + Streamable HTTP tests
npm run build     # Builds dist/cli.js

# Run locally on stdio
npm run dev:stdio

# Run locally on Streamable HTTP (http://localhost:3333/mcp)
npm run dev:http
```

---

## 📦 Publishing to GitHub, npm, Official MCP Registry & Anthropic Directory

Ready to push `meadowbee-mcp/` into its own public GitHub repository and submit to Anthropic, ChatGPT, and the Official MCP Registry? Follow the complete step-by-step checklist in **[`docs/PUBLISHING_GUIDE.md`](docs/PUBLISHING_GUIDE.md)**.

---

<div align="center">

Made with honey and wildflowers by **Beuk Studio** 🐝 · [Privacy Policy](PRIVACY.md) · [MIT License](LICENSE)

</div>
