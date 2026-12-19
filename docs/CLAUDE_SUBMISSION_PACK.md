# Claude Publishing & Submission Pack — MeadowBee (Free & Non-Monetized)

This pack has everything you need to publish **MeadowBee Spelling Coach** for free to **both** Claude surfaces:

1. **`claude.ai` Connectors Directory** (Web & Mobile) — hosted on **Google Cloud Run's free tier** in zero-login public mode (`MCP_PUBLIC_ONLY=true`)
2. **Claude Desktop Extension (`.mcpb`)** — one-click local bundle distributed via **GitHub Releases** (and optional npm)

> **100% Free & Non-Monetized**: Listing in the Claude Connectors Directory is free. The account that submits at `claude.ai/directory/manage` must be on a paid Claude plan (Pro, Max, Ultra, Team, or Enterprise). Note: the directory **no longer accepts MCPB desktop bundles** — the `.mcpb` ships via GitHub Releases only (Part 3).

---

## Part 1: Deploy Free-Tier HTTPS Endpoint to Google Cloud Run

> **Status: deployed ✅** — service `meadowbee-mcp`, project `meadowbee-533ca`, region `us-central1`.
> You only need this section to **redeploy** after changing the server code.

Google Cloud Run's free tier includes **2 million requests/month** and scales to **0 instances** when idle ([pricing](https://cloud.google.com/run/pricing)). The deploy script caps `--max-instances=3`, sets `--memory=256Mi`, enables per-IP rate limiting (`60 req/min/IP`), and locks the container to **`MCP_PUBLIC_ONLY=true`** so only the **6 read-only, zero-login public tools** are exposed.

### ⚠️ Folder layout on the Legion (two folders share a name)

| Path | What it is |
| :--- | :--- |
| `C:\Users\vikra\Projects\meadowbee-mcp\` | The MeadowBee **web app** (repo: `viklahan/meadowbee`). Its `scripts\` folder has **no** deploy script. |
| `C:\Users\vikra\Projects\meadowbee-mcp\meadowbee-mcp\` | The **MCP server** (repo: `viklahan/meadowbee-mcp`). **Run everything below from here.** |

### Step 1.1 — Redeploy (Git Bash, not PowerShell)

Open **Git Bash** and run:

```bash
cd /c/Users/vikra/Projects/meadowbee-mcp/meadowbee-mcp

# gcloud is installed but not on Git Bash's PATH
export PATH="/c/Program Files (x86)/Google/Cloud SDK/google-cloud-sdk/bin:$PATH"
export CLOUDSDK_CORE_DISABLE_PROMPTS=1

bash scripts/deploy-cloud-run.sh meadowbee-533ca
```

- No `chmod` needed — `bash scripts/...` runs it directly (and PowerShell has no `chmod`).
- Region and service name default to `us-central1` / `meadowbee-mcp`.
- Takes ~3–5 minutes (Cloud Build builds the `Dockerfile`, then two revisions roll out).
- If `gcloud` says you're not logged in: `gcloud auth login`, then `gcloud config set project meadowbee-533ca`.

**One-time setup (already done on `meadowbee-533ca` — only repeat for a new project):**

```bash
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com --project meadowbee-533ca
gcloud projects add-iam-policy-binding meadowbee-533ca \
  --member="serviceAccount:88136819932-compute@developer.gserviceaccount.com" \
  --role="roles/run.builder" --condition=None
```

(The IAM grant fixes `PERMISSION_DENIED: Build failed because the default service account is missing required IAM permissions`.)

The script prints the live URLs at the end. They are stable across redeploys:
- **MCP Server URL**: `https://meadowbee-mcp-ucocwd5roq-uc.a.run.app/mcp`
- **Privacy Policy URL**: `https://meadowbee-mcp-ucocwd5roq-uc.a.run.app/privacy`
- **Connector Icon URL**: `https://meadowbee-mcp-ucocwd5roq-uc.a.run.app/icon.png`

### Step 1.2 — Verify live (Git Bash)

```bash
B=https://meadowbee-mcp-ucocwd5roq-uc.a.run.app

# 1. Public-only mode: expect "mode":"public-only","toolCount":6
curl -fsS $B/health

# 2. Privacy policy and icon: expect 200 200
curl -s -o /dev/null -w "%{http_code} " $B/privacy; curl -s -o /dev/null -w "%{http_code}\n" $B/icon.png

# 3. MCP handshake: expect "serverInfo":{"name":"meadowbee-mcp",...}
curl -fsS -X POST $B/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"verify","version":"1.0.0"}}}'
```

> In PowerShell, use `curl.exe` instead of `curl` (plain `curl` is an alias for `Invoke-WebRequest` in Windows PowerShell 5.1).

---

## Part 2: Submit at `claude.ai/directory/manage` (10-step wizard)

Source of truth: Anthropic's official docs — <https://claude.com/docs/connectors/building/submission> and <https://claude.com/docs/connectors/building/review-criteria>. If the live portal differs from this pack, the portal wins.

**Who can submit:** a Pro, Max, Ultra, Team, or Enterprise claude.ai account (Team/Enterprise: an Owner). Free accounts can't. The listing belongs to the org you submit from. Progress auto-saves in the browser.

### Before you open the portal (5 minutes)
1. In claude.ai → **Settings → Connectors → Add custom connector**, paste `https://meadowbee-mcp-ucocwd5roq-uc.a.run.app/mcp`.
2. In a new chat, run each of the 6 tools once (use the three test prompts at the bottom of this section). Step 8 of the wizard asks you to confirm you did this.

### The wizard: **Submit new → MCP connector**

| Step | What to enter |
| :--- | :--- |
| **1. Connection** | `https://meadowbee-mcp-ucocwd5roq-uc.a.run.app/mcp` (or pick the custom connector you just added) |
| **2. Tools** | Auto-synced. Expect **6 tools, all read-only**, each with a title. Nothing to fix. |
| **3. Listing** | See the field table below |
| **4. Use cases** | Primary use: spelling bee practice and quizzes for kids, parents, teachers. Prerequisites: **none** (no account, plan, or setup). Data access: **reads only** |
| **5. Company** | Company: `Beuk Studio` · Website: `https://meadowbee.amplify.app/` · Primary contact: the email you want review updates sent to |
| **6. Authentication** | Users do **not** need to sign in → choose the no-authentication option |
| **7. Data handling** | API is **your own**. Personal health data: **No**. Sponsored content: **No** |
| **8. Test & launch** | Confirm you ran every tool (done in the prep step). Don't paste credentials anywhere — none are needed |
| **9. Compliance** | Read and accept all **seven** policy acknowledgments (all are required) |
| **10. Review and submit** | Check for quality warnings (e.g. answers flagged as too short), then **Submit** |

### Step 3 — Listing fields

| Field (limit) | Value |
| :--- | :--- |
| **Server name** (100) | `MeadowBee Spelling Coach` |
| **One-liner** (200) | the tagline below (151 chars) |
| **Description** (2,000) | the full description below (~1,300 chars) |
| **Categories** (1–5) | `Education` (add others only if they genuinely fit) |
| **Documentation URL** | `https://github.com/viklahan/meadowbee-mcp#readme` |
| **Privacy policy URL** | `https://meadowbee-mcp-ucocwd5roq-uc.a.run.app/privacy` |
| **Support contact** | `https://github.com/viklahan/meadowbee-mcp/issues` |
| **Icon** | Upload `meadowbee-mcp/assets/icon-512.png` (512×512 PNG; also served at `https://meadowbee-mcp-ucocwd5roq-uc.a.run.app/icon.png`) |
| **URL slug** | `meadowbee-spelling-coach` — ⚠️ **permanent once published**, choose deliberately |

### One-liner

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

Privacy first: no sign-in, no cookies, and no personal information requested. MeadowBee never stores spelling attempts, word lists, or conversations.
```

### Test prompts (for your own step-8 testing; the wizard has no field for these)

**Prompt 1 — No-Spoiler Spelling Bee Quiz & Grading**
```text
Act as Zinnia Bee from MeadowBee and give me a 3-word One Bee spelling quiz without spoiling the spellings. Give me the first word’s clues, then grade my attempt when I reply.
```

**Prompt 2 — Word of the Day & Printable Classroom Study Sheet**
```text
What is today’s MeadowBee Word of the Day? Also generate a printable study sheet titled "Week 7 Meadow Words" for the words clover, lantern, meadow, orchard, and pebble.
```

**Prompt 3 — Free 12-Sticker Pack & Word Clues**
```text
Give me a kid-friendly Memory Trick and clues for the word "kaleidoscope", and show me MeadowBee’s free 12-sticker pack so my student can pick a printable reward sticker.
```

### After you submit
- Status lives on the connector's card at `claude.ai/directory/manage`: **Draft → In review → Approved → (you click) Publish → Published**. *Changes requested* / *Not approved* come with notes; fix and resubmit.
- **Approved is not live** — someone must click **Publish**. Editing before publishing sends it back to review.
- Default label is **Community**; Anthropic may escalate to **Verified** on its own (no application).
- No fixed review timeline. Questions: `mcp-review@anthropic.com` (include listing name, org, status).

---

## Part 3: Build & Share the One-Click Claude Desktop Extension (`.mcpb`)

Unlike `claude.ai` web connectors (which require HTTPS), **Claude Desktop** supports local one-click **`.mcpb`** extension bundles. The `.mcpb` bundle includes all **12 tools** (the 6 instant public tools + 6 optional Firebase Family Sync tools whose tokens are stored securely in the user's OS Keychain).

### Step 3.1 — Build the `.mcpb` bundle

```bash
cd /c/Users/vikra/Projects/meadowbee-mcp/meadowbee-mcp
npm run pack:mcpb
```

This outputs:
```text
C:\Users\vikra\Projects\meadowbee-mcp\meadowbee-mcp\release\meadowbee-mcp-v1.0.0.mcpb
```

### Step 3.2 — Test locally in Claude Desktop

1. Double-click `meadowbee-mcp-v1.0.0.mcpb` (or drag it into **Claude Desktop → Settings → Extensions**).
2. Leave the three optional Firebase fields blank for instant zero-login public spelling mode.
3. Click **Install / Enable**, then ask Claude: *"Run a 3-word MeadowBee spelling bee round for a 3rd grader."*

### Step 3.3 — Published on GitHub Releases ✅

- Release: <https://github.com/viklahan/meadowbee-mcp/releases/tag/v1.0.0>
- Direct download: <https://github.com/viklahan/meadowbee-mcp/releases/download/v1.0.0/meadowbee-mcp-v1.0.0.mcpb>
- SHA-256: `b0993c36058fc06368e87c3640f3c11e5acb4406e559c058d036f7074983ced0`

For a future version: bump `version` in `package.json` + `manifest.json` + `server.json`, run `npm run pack:mcpb`, then `gh release create vX.Y.Z release/meadowbee-mcp-vX.Y.Z.mcpb`.
