# 🚀 Publishing & Directory Submission Guide — `meadowbee-mcp`

This guide walks you step-by-step through pushing `meadowbee-mcp` to its **own separate GitHub repository**, publishing the CLI to **npm**, registering in the **Official MCP Registry**, deploying the **Remote Streamable HTTP** server, and submitting to **Anthropic's Claude Connectors Directory** and **ChatGPT**.

---

## Step 1 — Push `meadowbee-mcp` to Its Own GitHub Repository

1. Create a new public GitHub repository named **`meadowbee-mcp`** under your GitHub account or org (e.g., `https://github.com/<your-username>/meadowbee-mcp`).
2. Copy the `meadowbee-mcp/` folder to its own clean directory (or initialize directly inside it):
   ```bash
   cd meadowbee-mcp
   git init -b main
   git add .
   git commit -m "Initial release: MeadowBee MCP server v1.0.0"
   git remote add origin https://github.com/<your-username>/meadowbee-mcp.git
   git push -u origin main
   ```
3. Update the placeholder `your-org` / `mcp.meadowbee.example.com` strings in `package.json`, `server.json`, and `README.md` with your real GitHub username and deployed HTTPS domain.

---

## Step 2 — Deploy the Remote Streamable HTTP Server (Required for `claude.ai` & ChatGPT)

Both **Anthropic Claude Connectors (`claude.ai`)** and **ChatGPT Custom Connectors** require a publicly reachable HTTPS endpoint speaking **Streamable HTTP** at `/mcp`.

### Option A: Google Cloud Run (Recommended — Scales to Zero, Free Tier Friendly)
```bash
gcloud run deploy meadowbee-mcp \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars "MCP_TRANSPORT=http,PUBLIC_BASE_URL=https://<your-cloud-run-url>,ALLOWED_ORIGINS=https://claude.ai,https://chatgpt.com,https://meadowbee.amplify.app"
```

### Option B: Render / Fly.io / Railway
Connect your new `meadowbee-mcp` GitHub repository and deploy using the included **`Dockerfile`**. Set these environment variables:
- `MCP_TRANSPORT=http`
- `PUBLIC_BASE_URL=https://<your-public-https-domain>`
- `ALLOWED_ORIGINS=https://claude.ai,https://chatgpt.com,https://meadowbee.amplify.app`
- *(Optional for Family Sync)* `FIREBASE_PROJECT_ID`, `FIREBASE_DATABASE_ID`, and `MEADOWBEE_OAUTH_ISSUER`

Verify your live deployment:
```bash
curl https://<your-public-https-domain>/health
curl https://<your-public-https-domain>/.well-known/oauth-protected-resource
```

---

## Step 3 — Publish the Local `stdio` Package to npm

Publishing to npm lets Claude Desktop, Claude Code, Cursor, VS Code, and Gemini CLI users connect in one line (`npx -y meadowbee-mcp`):

```bash
npm login
npm publish   # prepublishOnly runs lint, tests and build first
```

---

## Step 4 — Publish to the Official MCP Registry (`registry.modelcontextprotocol.io`)

The included **`server.json`** conforms to the Official MCP Registry schema and declares both your npm `stdio` package and your remote `streamable-http` endpoint.

`server.json` is already filled in for `io.github.viklahan/meadowbee-mcp`, and `package.json` carries the matching `mcpName` the registry checks. Publish to npm first (Step 3), then:

1. Keep `version` in `package.json`, `server.json` and `server.json` `packages[0].version` in sync.
2. Install the official `mcp-publisher` CLI (it is not on npm):
   ```bash
   # macOS/Linux
   curl -L "https://github.com/modelcontextprotocol/registry/releases/latest/download/mcp-publisher_$(uname -s | tr '[:upper:]' '[:lower:]')_$(uname -m | sed 's/x86_64/amd64/;s/aarch64/arm64/').tar.gz" | tar xz mcp-publisher
   # or: brew install mcp-publisher
   ```
3. Log in with the GitHub account that owns the `io.github.viklahan` namespace and publish:
   ```bash
   ./mcp-publisher login github
   ./mcp-publisher publish
   ```

---

## Step 5 — Submit to Anthropic Claude Connectors Directory (`claude.ai/directory/manage`)

Everything Anthropic's automated & manual review checks is already built into `meadowbee-mcp`:

- [x] **Public HTTPS Streamable HTTP endpoint** at `/mcp` responding well under 10 seconds
- [x] **Focused 12-tool catalog** (within Anthropic's recommended 8–15 tool range)
- [x] **Mandatory tool annotations** (`title`, `readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`) on every single tool
- [x] **RFC 9728 & RFC 8414 OAuth discovery** at `/.well-known/oauth-protected-resource` and `/.well-known/oauth-authorization-server`
- [x] **Public Privacy Policy** (`PRIVACY.md`) and **MIT License** (`LICENSE`)
- [x] **Zero-credential smoke-testable public tools** (6 read-only spelling/sticker/sheet tools work immediately for automated reviewers!)

### Submission Steps
1. Open **[claude.ai/directory/manage](https://claude.ai/directory/manage)** → **Submit new** → **MCP connector**.
2. Enter your deployed HTTPS endpoint: `https://<your-public-https-domain>/mcp`.
3. Link your public `PRIVACY.md` URL (e.g., `https://github.com/<your-username>/meadowbee-mcp/blob/main/PRIVACY.md`) and live app (`https://meadowbee.amplify.app/`).
4. Provide 3 sample review prompts:
   - *"Give me today's MeadowBee Word of the Day and quiz me without spoiling the spelling."*
   - *"Generate a 5-word One Bee study sheet for Clover with Memory Tricks."*
   - *"Show me all 12 free MeadowBee character stickers and how to print them."*

---

## Step 6 — Connect in ChatGPT Custom Connectors

1. In ChatGPT (**Settings → Connectors / Developer Mode**), click **Add custom MCP server**.
2. Paste `https://<your-public-https-domain>/mcp` and name it **MeadowBee**.
3. ChatGPT automatically imports all 13 annotated tools and asks for confirmation before any Family Sync write actions.
