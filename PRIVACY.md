# Privacy Policy — MeadowBee MCP Server (Beuk Studio)

*Last updated: December 2026*

MeadowBee is a **100% free, non-commercial** spelling bee companion built by **Beuk Studio** for families, parents, teachers, and young spellers. We treat family and student privacy with utmost care.

## 1. Free & Non-Commercial Mission
- MeadowBee MCP is completely free to use and is **not monetized**.
- We never display ads, never sell or share user data with data brokers, and never use children's spelling practice to train external AI models.

## 2. Public Mode (`claude.ai` Connectors Directory & Zero-Login Tools)
When using MeadowBee MCP's 6 public, read-only spelling tools—**Word of the Day**, **Spelling Bee Quiz**, **Check Spelling**, **Word Clues & Memory Trick**, **Study Sheet Generator**, and **Free 12-Sticker Pack**:
- **No Personal Information Requested**: No sign-in, email address, child profile, or API key is required.
- **How Responses Are Delivered**: Tool responses (word clues, letter-by-letter spelling checks, printable study sheets, and free sticker catalog links) are computed ephemerally in memory and returned directly to your AI client—including **Anthropic (`claude.ai` and Claude Desktop)**, ChatGPT, Cursor, VS Code, or Gemini CLI. Your AI client governs how your conversation history is handled under its own privacy policy.
- **No Application Logging of Tool Data**: Tool arguments (such as spelling attempts, child first names placed on study sheets, or custom word lists) are **never stored** in databases, analytics tools, or application logs. The hosting platform's automatic request logs are described in section 6.
- **Rate-Limiting Safety**: The public HTTPS endpoint uses transient in-memory per-IP request counters (expiring automatically every 60 seconds) solely to prevent abuse and keep free hosting reliable.

## 3. Optional Local Parent-Linked Family Sync (Claude Desktop `.mcpb` & Self-Hosted)
When a parent explicitly enables optional Family Sync inside the local **Claude Desktop extension (`.mcpb`)** or a self-hosted server:
- The server acts strictly as a stateless pass-through to the family's own MeadowBee Cloud Firestore documents (`users/{parentUid}/...`).
- In Claude Desktop, sensitive tokens are stored locally in your operating system's Keychain (`sensitive: true`) and are never transmitted to Beuk Studio.
- Access is enforced cryptographically by Firebase Authentication and MeadowBee's owner-only `firestore.rules`—one family can never read or modify another family's records.
- Tokens are held only for the duration of a single request and are **never logged or persisted** by the MCP server.

## 4. Children's Privacy (COPPA-Minded Design)
- Public spelling tools work with zero personal data from children.
- Only parents, guardians, or educators should enable optional Family Sync inside third-party AI assistants.

## 5. Data Deletion & User Control
Parents and teachers can disconnect the MeadowBee connector anytime inside **Claude (`claude.ai` → Settings → Connectors)**, remove the local `.mcpb` extension in **Claude Desktop**, or delete kid accounts and custom word lists directly inside the MeadowBee app (**Parent Hub**).

## 6. Hosting & Third Parties
- **Hosting**: The public connector runs on **Google Cloud Run**. Google Cloud automatically records a standard request log for each call: IP address, user agent, requested URL, response status, size, and timing. These logs do **not** include request bodies (your spelling words, attempts, or names). They are kept in Google Cloud Logging for **30 days** and then deleted automatically, and are used only to operate, secure, and debug the service.
- **No sale or sharing**: We do not sell, rent, or share any data with advertisers, data brokers, or other third parties. Data is disclosed only if required by law.
- **Your AI client**: Tool responses go back to the AI assistant you use (for example Anthropic's Claude). That provider's own privacy policy governs your conversations.

## 7. Contact
Questions, data requests, or privacy concerns: open an issue at <https://github.com/viklahan/meadowbee-mcp/issues>.
