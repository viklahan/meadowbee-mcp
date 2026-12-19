# Claude Publishing & Submission Pack — MeadowBee (Free & Non-Monetized)

This pack has everything you need to publish **MeadowBee Spelling Coach** for free to **both** Claude surfaces:

1. **`claude.ai` Connectors Directory** (Web & Mobile) — hosted on **Google Cloud Run's free tier** in zero-login public mode (`MCP_PUBLIC_ONLY=true`)
2. **Claude Desktop Extension (`.mcpb`)** — one-click local bundle distributed via **GitHub Releases** (and optional npm)

> **100% Free & Non-Monetized**: Listing in Anthropic's Claude Connectors Directory is completely free and does not require any monetization, billing, or paid plans for your users. (Anthropic only requires the developer account submitting at `claude.ai/directory/manage` to have an active paid Claude plan—Pro, Max, Team, or Enterprise—to access the submission portal.)

---

## Part 1: Deploy Free-Tier HTTPS Endpoint to Google Cloud Run

Google Cloud Run's free tier includes **2 million requests/month** and scales to **0 instances** when idle. Our deploy script caps `--max-instances=3`, sets `--memory=256Mi`, enables per-IP rate limiting (`60 req/min/IP`), and locks the container to **`MCP_PUBLIC_ONLY=true`** so only the **6 read-only, zero-login public tools** are exposed.

### Step 1.1 — Deploy with one command

```bash
cd meadowbee-mcp
chmod +x scripts/deploy-cloud-run.sh
./scripts/deploy-cloud-run.sh meadowbee-533ca us-central1 meadowbee-mcp
```

Copy the three live HTTPS URLs printed at the end:
- **MCP Server URL**: `https://meadowbee-mcp-ucocwd5roq-uc.a.run.app/mcp`
- **Privacy Policy URL**: `https://meadowbee-mcp-ucocwd5roq-uc.a.run.app/privacy`
- **Connector Icon URL**: `https://meadowbee-mcp-ucocwd5roq-uc.a.run.app/icon.png`

### Step 1.2 — Quick live verification before submitting

```bash
# 1. Confirm public-only mode (6 tools, nonCommercial: true)
curl -fsS https://meadowbee-mcp-ucocwd5roq-uc.a.run.app/health

# 2. Confirm Privacy Policy page renders (HTTP 200)
curl -I https://meadowbee-mcp-ucocwd5roq-uc.a.run.app/privacy

# 3. Confirm 512x512 PNG connector icon serves (HTTP 200)
curl -I https://meadowbee-mcp-ucocwd5roq-uc.a.run.app/icon.png

# 4. Confirm Streamable HTTP MCP handshake succeeds
curl -fsS -X POST https://meadowbee-mcp-ucocwd5roq-uc.a.run.app/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"verify","version":"1.0.0"}}}'
```

---

## Part 2: Copy-Paste Form Values for `claude.ai/directory/manage`

Open **https://claude.ai/directory/manage** and paste these exact values:

| Form Field | Copy-Paste Value |
| :--- | :--- |
| **Connector Name** | `MeadowBee Spelling Coach` |
| **Publisher / Organization** | `Beuk Studio` |
| **Category** | `Education` |
| **Pricing / Monetization** | `Free (non-commercial educational tool, no login or paid tiers)` |
| **Authentication Type** | `None (Public / No Authentication Required)` |
| **Remote MCP Server URL** | `https://meadowbee-mcp-ucocwd5roq-uc.a.run.app/mcp` |
| **Privacy Policy URL** | `https://meadowbee-mcp-ucocwd5roq-uc.a.run.app/privacy` |
| **Homepage / Website URL** | `https://meadowbee.amplify.app/` |
| **Support / Documentation URL** | `https://github.com/viklahan/meadowbee-mcp/issues` |
| **Connector Icon Upload** | Upload `meadowbee-mcp/assets/icon-512.png` (512×512 PNG) |

### Short Tagline *(152 characters — under Anthropic's 200-char limit)*

```text
Free, kid-safe spelling bee coach: no-spoiler quizzes with clues & memory tricks, Word of the Day, printable study sheets, and free MeadowBee stickers.
```

### Full Directory Description

```text
MeadowBee Spelling Coach (by Beuk Studio) is a 100% free, non-commercial spelling bee practice companion for families, students, classroom teachers, and homeschoolers.

Connect MeadowBee to Claude with zero sign-up required to unlock 6 read-only educational tools:
• No-Spoiler Spelling Bee Quizzes — Run One Bee, Two Bee, or Three Bee rounds with pronunciation, language of origin, definitions, and masked example sentences so Claude never accidentally gives away the spelling.
• Gentle Letter-by-Letter Grading & Memory Tricks — Check any spelling attempt with visual letter-by-letter feedback and kid-friendly mnemonic memory tricks.
• Deterministic Word of the Day — Practice a fresh daily bee word with Bee Judge clues and word history.
• Word Clues & Syllable Coaching — Inspect syllables, origin, definition, and phonetic coaching tips for any English word.
• Printable Study & Parent Quiz Sheets — Turn up to 100 weekly classroom words into clean Markdown study sheets for kids or masked quiz sheets for parents and teachers.
• Free 12-Sticker Pack Giveaway — Browse and share MeadowBee’s free printable character and meadow die-cut stickers.

Privacy first: MeadowBee collects zero personal data, sets zero cookies, and stores zero conversation or student attempt logs.
```

### 3 Reviewer Test Prompts *(Paste into the Anthropic review form)*

**Prompt 1 — No-Spoiler Spelling Bee Quiz & Grading**
```text
Act as Zinnia Bee from MeadowBee and give me a 3-word One Bee spelling quiz without spoiling the spellings. Give me the first word’s clues, then grade my attempt when I reply.
```

**Prompt 2 — Word of the Day & Printable Classroom Study Sheet**
```text
What is today’s MeadowBee Word of the Day? Also generate a printable study sheet titled "Week 7 Meadow Words" for the words clover, lantern, meadow, orchard, and rhythm.
```

**Prompt 3 — Free 12-Sticker Pack & Word Clues**
```text
Give me a kid-friendly Memory Trick and clues for the word "phantom", and show me MeadowBee’s free 12-sticker pack so my student can pick a printable reward sticker.
```

### Reviewer Notes *(Optional reviewer comments box)*

```text
This is a 100% free, non-commercial educational connector built by Beuk Studio for families and teachers.
- No login, OAuth, API key, or test account is required.
- All 6 exposed tools are strictly read-only (readOnlyHint: true, destructiveHint: false) and stateless.
- Zero personal data is collected or logged. See our live Privacy Policy at https://meadowbee-mcp-ucocwd5roq-uc.a.run.app/privacy.
```

---

## Part 3: Build & Share the One-Click Claude Desktop Extension (`.mcpb`)

Unlike `claude.ai` web connectors (which require HTTPS), **Claude Desktop** supports local one-click **`.mcpb`** extension bundles. The `.mcpb` bundle includes all **12 tools** (the 6 instant public tools + 6 optional Firebase Family Sync tools whose tokens are stored securely in the user's OS Keychain).

### Step 3.1 — Build the `.mcpb` bundle

```bash
cd meadowbee-mcp
npm run pack:mcpb
```

This outputs:
```text
meadowbee-mcp/release/meadowbee-mcp-v1.0.0.mcpb
```

### Step 3.2 — Test locally in Claude Desktop

1. Double-click `meadowbee-mcp-v1.0.0.mcpb` (or drag it into **Claude Desktop → Settings → Extensions**).
2. Leave the three optional Firebase fields blank for instant zero-login public spelling mode.
3. Click **Install / Enable**, then ask Claude: *"Run a 3-word MeadowBee spelling bee round for a 3rd grader."*

### Step 3.3 — Publish to GitHub Releases

1. Push the standalone `meadowbee-mcp/` folder to its own public GitHub repo (`https://github.com/viklahan/meadowbee-mcp`).
2. Create a GitHub Release tagged **`v1.0.0`** and attach **`meadowbee-mcp-v1.0.0.mcpb`** as a release asset.
3. Share the direct download link so any Claude Desktop user can install MeadowBee in one click—completely free!
