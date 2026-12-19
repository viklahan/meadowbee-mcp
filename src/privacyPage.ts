import { MEADOWBEE_LINKS } from './data/stickers.js';

/**
 * Self-contained HTML Privacy Policy page served at GET /privacy.
 * Meets Anthropic Connectors Directory requirements:
 * - Explicitly names Anthropic (claude.ai and Claude Desktop) as an AI client
 * - Documents zero personal data collection and zero log retention in Public Mode
 * - Clearly states MeadowBee's free, non-commercial educational mission
 */
export function renderPrivacyPolicyHtml(): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Privacy Policy — MeadowBee Spelling Coach (Beuk Studio)</title>
    <style>
      :root {
        --bg: #fbf9f1;
        --card: #ffffff;
        --ink: #1c2b1e;
        --muted: #516354;
        --border: #dce5d5;
        --accent: #2a7d4f;
        --honey: #c27a0a;
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        padding: 2rem 1rem 4rem;
        background: var(--bg);
        color: var(--ink);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        line-height: 1.65;
      }
      main {
        max-width: 760px;
        margin: 0 auto;
        background: var(--card);
        border: 1px solid var(--border);
        border-radius: 20px;
        padding: 2.25rem;
        box-shadow: 0 10px 30px rgba(28, 43, 30, 0.05);
      }
      header {
        display: flex;
        align-items: center;
        gap: 1rem;
        border-bottom: 1px solid var(--border);
        padding-bottom: 1.25rem;
        margin-bottom: 1.5rem;
      }
      header img {
        width: 56px;
        height: 56px;
        border-radius: 14px;
        border: 1px solid var(--border);
      }
      h1 {
        margin: 0;
        font-size: 1.5rem;
        line-height: 1.2;
      }
      .subtitle {
        margin: 0.25rem 0 0;
        font-size: 0.9rem;
        color: var(--muted);
      }
      .callout {
        background: #f2f8f4;
        border: 1px solid #c6e5d0;
        border-radius: 14px;
        padding: 1rem 1.25rem;
        margin: 1.25rem 0;
        font-size: 0.95rem;
      }
      h2 {
        margin: 1.75rem 0 0.5rem;
        font-size: 1.1rem;
        color: var(--accent);
      }
      p, li { color: var(--ink); font-size: 0.96rem; }
      ul { padding-left: 1.25rem; }
      a { color: var(--honey); font-weight: 600; text-decoration: none; }
      a:hover { text-decoration: underline; }
      footer {
        margin-top: 2rem;
        padding-top: 1rem;
        border-top: 1px solid var(--border);
        font-size: 0.85rem;
        color: var(--muted);
      }
    </style>
  </head>
  <body>
    <main>
      <header>
        <img src="/icon.png" alt="MeadowBee emblem" width="56" height="56" />
        <div>
          <h1>Privacy Policy — MeadowBee MCP Server</h1>
          <p class="subtitle">Beuk Studio · Free, Non-Commercial Educational Tool · Last updated December 2026</p>
        </div>
      </header>

      <div class="callout">
        <strong>Summary for Families &amp; Educators:</strong> MeadowBee is a 100% free, non-commercial spelling bee
        learning companion. In public connector mode (such as on <strong>Claude / claude.ai</strong>), MeadowBee
        requires <strong>no sign-in</strong>, asks for <strong>no personal information</strong>, sets <strong>no cookies</strong>,
        and keeps <strong>no conversation or spelling logs</strong>. Our hosting provider keeps standard request logs
        (including IP address) for up to 30 days; see section 6.
      </div>

      <h2>1. Free &amp; Non-Commercial Mission</h2>
      <p>
        MeadowBee MCP is offered free of charge by Beuk Studio for families, students, classroom teachers, and
        homeschoolers. We do not monetize this connector, display advertisements, sell user information, or build
        advertising profiles.
      </p>

      <h2>2. Public Mode (Claude.ai Connectors Directory &amp; Zero-Login Tools)</h2>
      <p>
        When you use MeadowBee’s six public read-only tools—<em>Word of the Day</em>, <em>Spelling Bee Quiz</em>,
        <em>Check Spelling</em>, <em>Word Clues &amp; Memory Trick</em>, <em>Printable Study Sheet Generator</em>,
        and <em>Free 12-Sticker Pack</em>:
      </p>
      <ul>
        <li><strong>Data Collected:</strong> None. No account, email address, child name, or API key is requested.</li>
        <li><strong>Processing &amp; AI Client Delivery:</strong> Spelling words, quiz clues, and study sheets are
          computed ephemerally in memory and returned directly to your chosen AI client—including
          <strong>Anthropic (claude.ai and Claude Desktop)</strong>, ChatGPT, Cursor, or Gemini CLI.</li>
        <li><strong>Retention:</strong> Tool call parameters (such as a spelling attempt, a child’s first name on a
          study sheet, or a word list) are never written to disk, databases, analytics services, or application logs.
          The hosting platform’s automatic request logs are described in section 6.</li>
        <li><strong>Abuse Protection:</strong> Transient in-memory IP rate limiting may temporarily count request volume
          per minute to protect free-tier availability; counters expire automatically within 60 seconds and are never
          persisted.</li>
      </ul>

      <h2>3. Optional Local Family Sync (Claude Desktop &amp; Self-Hosted Only)</h2>
      <p>
        Families who install the local Claude Desktop extension (<code>.mcpb</code>) or self-host the server may
        optionally connect their own MeadowBee Firebase family account:
      </p>
      <ul>
        <li>Credentials are stored locally on the parent’s own device (using the operating system Keychain in Claude
          Desktop) and are never sent to Beuk Studio.</li>
        <li>Access is enforced by Firebase Authentication and strict owner-only Firestore rules so one family can never
          access another family’s records.</li>
      </ul>

      <h2>4. Children’s Privacy (COPPA-Minded Design)</h2>
      <p>
        MeadowBee is crafted for young spellers and their families. Public spelling practice requires no personal
        information from children. Only a parent or guardian should enable optional local Family Sync inside an AI
        assistant. MeadowBee never uses children’s spelling practice to train AI models.
      </p>

      <h2>5. Your Controls &amp; Unlinking</h2>
      <p>
        You may disconnect the MeadowBee connector at any time inside your Claude settings or remove the local
        <code>.mcpb</code> extension in Claude Desktop. Visit the MeadowBee web app at
        <a href="${MEADOWBEE_LINKS.liveApp}" rel="noopener noreferrer">${MEADOWBEE_LINKS.liveApp}</a> to learn more or
        claim the <a href="${MEADOWBEE_LINKS.freeStickerPack}" rel="noopener noreferrer">Free 12-Sticker Pack</a>.
      </p>

      <h2>6. Hosting &amp; Third Parties</h2>
      <ul>
        <li><strong>Hosting:</strong> The public connector runs on Google Cloud Run. Google Cloud automatically records
          a standard request log for each call: IP address, user agent, requested URL, response status, size, and
          timing. These logs do <em>not</em> include request bodies (your spelling words, attempts, or names). They
          are kept in Google Cloud Logging for 30 days and then deleted automatically, and are used only for
          operating, securing, and debugging the service.</li>
        <li><strong>No sale or sharing:</strong> We do not sell, rent, or share any data with advertisers, data
          brokers, or other third parties. Data is disclosed only if required by law.</li>
        <li><strong>Your AI client:</strong> Tool responses go back to the AI assistant you use (for example Anthropic’s
          Claude). That provider’s own privacy policy governs your conversations.</li>
      </ul>

      <h2>7. Contact</h2>
      <p>
        Questions, data requests, or privacy concerns: open an issue at
        <a href="https://github.com/viklahan/meadowbee-mcp/issues" rel="noopener noreferrer">github.com/viklahan/meadowbee-mcp/issues</a>.
      </p>

      <footer>
        Made with honey and wildflowers by Beuk Studio · MIT Licensed · Non-commercial educational project.
      </footer>
    </main>
  </body>
</html>`;
}
