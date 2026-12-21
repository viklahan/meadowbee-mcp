import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createMeadowBeeMcpServer, isPublicOnlyEnv, SERVER_NAME, SERVER_VERSION } from './server.js';
import { extractUidFromJwt } from './core/firestoreClient.js';
import { MEADOWBEE_LINKS } from './data/stickers.js';
import { renderPrivacyPolicyHtml } from './privacyPage.js';
import type { FamilyAuthContext } from './types.js';

export interface HttpServerOptions {
  port?: number;
  host?: string;
  publicBaseUrl?: string;
  allowedOrigins?: string[];
  oauthIssuer?: string;
  /** When true, exposes only the 6 zero-auth public spelling tools (ideal for claude.ai Directory). */
  publicOnly?: boolean;
  /** Max POST /mcp requests per IP per window (default 60). Set 0 to disable. */
  rateLimitMax?: number;
  /** Rate limit window in milliseconds (default 60000). */
  rateLimitWindowMs?: number;
  /** Optional custom path to the 512x512 connector PNG icon. */
  iconPath?: string;
}

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ICON_PATH = path.resolve(MODULE_DIR, '..', 'assets', 'icon-512.png');

function parseAllowedOrigins(raw?: string): string[] {
  const defaults = ['https://claude.ai', 'https://chatgpt.com', 'https://meadowbee.amplify.app'];
  if (!raw || !raw.trim()) return defaults;
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^https?:\/\/[^/\s]+$/i.test(s));
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : fallback;
}

/** Extracts an optional Firebase ID token from the incoming Authorization: Bearer header. */
function extractAuthFromRequest(req: Request): Partial<FamilyAuthContext> {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return {};
  const match = header.match(/^Bearer\s+([^\s]+)$/i);
  if (!match) return {};
  const idToken = match[1].trim();
  const parentUid = extractUidFromJwt(idToken) ?? undefined;
  return {
    idToken,
    parentUid,
  };
}

/**
 * Lightweight, zero-dependency in-memory per-IP rate limiter to protect
 * free-tier Cloud Run hosting from traffic spikes or accidental loops.
 * Buckets expire automatically and the map size is capped to prevent memory growth.
 */
function createPerIpRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  const MAX_TRACKED_IPS = 5000;

  return (req: Request, res: Response, next: NextFunction) => {
    if (maxRequests <= 0) {
      next();
      return;
    }

    const now = Date.now();
    // Opportunistic prune when bucket map grows large
    if (buckets.size > MAX_TRACKED_IPS) {
      for (const [key, entry] of buckets) {
        if (entry.resetAt <= now) buckets.delete(key);
      }
      if (buckets.size > MAX_TRACKED_IPS) {
        buckets.clear();
      }
    }

    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const current = buckets.get(ip);

    if (!current || current.resetAt <= now) {
      buckets.set(ip, { count: 1, resetAt: now + windowMs });
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - 1)));
      next();
      return;
    }

    current.count += 1;
    if (current.count > maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.status(429).json({
        jsonrpc: '2.0',
        error: {
          code: -32000,
          message: `Rate limit exceeded. Please wait ${retryAfterSec}s before trying again.`,
        },
        id: null,
      });
      return;
    }

    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - current.count)));
    next();
  };
}

/**
 * Creates the Express app serving:
 * - POST /mcp (MCP Streamable HTTP transport — Anthropic & ChatGPT standard)
 * - GET /health (fast liveness check for Cloud Run / Anthropic health badge)
 * - GET /privacy (human-readable HTML Privacy Policy naming Anthropic / Claude)
 * - GET /icon.png (512x512 MeadowBee Beuk Studio connector icon)
 * - GET /.well-known/oauth-protected-resource (RFC 9728 OAuth 2.1 discovery)
 * - GET /.well-known/oauth-authorization-server (RFC 8414 metadata when OAuth issuer is configured)
 */
export function createMeadowBeeHttpApp(options: HttpServerOptions = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  const publicOnly = options.publicOnly ?? isPublicOnlyEnv();
  const allowedOrigins = new Set(
    options.allowedOrigins ?? parseAllowedOrigins(process.env.ALLOWED_ORIGINS)
  );
  const publicBaseUrl = (
    options.publicBaseUrl ??
    process.env.PUBLIC_BASE_URL ??
    `http://localhost:${options.port ?? Number(process.env.PORT || 3333)}`
  ).replace(/\/+$/, '');
  const oauthIssuer = (options.oauthIssuer ?? process.env.MEADOWBEE_OAUTH_ISSUER ?? '').trim();
  const rateLimitMax = options.rateLimitMax ?? parsePositiveInt(process.env.MCP_RATE_LIMIT_MAX, 60);
  const rateLimitWindowMs =
    options.rateLimitWindowMs ?? parsePositiveInt(process.env.MCP_RATE_LIMIT_WINDOW_MS, 60_000);
  const iconPath = options.iconPath ?? DEFAULT_ICON_PATH;
  const cachedIconBuffer = fs.existsSync(iconPath) ? fs.readFileSync(iconPath) : null;
  const cachedPrivacyHtml = renderPrivacyPolicyHtml();

  // Baseline security headers & strict CORS hygiene
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    const origin = req.headers.origin;
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      if (!publicOnly) {
        res.setHeader('Access-Control-Allow-Credentials', 'true');
      }
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, Mcp-Session-Id, Mcp-Protocol-Version'
      );
      res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Liveness & Connector Health Check
  app.get('/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      server: SERVER_NAME,
      version: SERVER_VERSION,
      transport: 'streamable-http',
      mode: publicOnly ? 'public-only' : 'full',
      toolCount: publicOnly ? 6 : 13,
      nonCommercial: true,
      mcpEndpoint: `${publicBaseUrl}/mcp`,
      privacyUrl: `${publicBaseUrl}/privacy`,
      iconUrl: `${publicBaseUrl}/icon.png`,
      appUrl: MEADOWBEE_LINKS.liveApp,
    });
  });

  // Human-readable HTML Privacy Policy (required URL for Anthropic Connectors Directory)
  app.get('/privacy', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.status(200).send(cachedPrivacyHtml);
  });

  // Official 512x512 MeadowBee Connector Icon
  app.get('/icon.png', (_req: Request, res: Response) => {
    if (!cachedIconBuffer) {
      res.status(404).json({ error: 'Connector icon not found' });
      return;
    }
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.status(200).send(cachedIconBuffer);
  });

  // Friendly root landing info (HTML page for browsers, JSON for API/CLI clients)
  app.get('/', (req: Request, res: Response) => {
    const accept = typeof req.headers.accept === 'string' ? req.headers.accept : '';
    if (accept.includes('text/html')) {
      const escapeHtml = (value: string) =>
        value
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      const safeVersion = escapeHtml(SERVER_VERSION);
      const modeLabel = publicOnly ? 'Public-Only Mode (6 Read-Only Tools)' : 'Full Mode (13 Tools)';
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.status(200).send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>MeadowBee Spelling Coach — MCP Server</title>
    <style>
      :root { --bg:#fbf9f1; --card:#ffffff; --ink:#1c2b1e; --muted:#516354; --border:#dce5d5; --accent:#2a7d4f; --honey:#c27a0a; }
      * { box-sizing: border-box; }
      body { margin: 0; padding: 2.5rem 1rem; background: var(--bg); color: var(--ink); font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; line-height: 1.6; }
      main { max-width: 720px; margin: 0 auto; background: var(--card); border: 1px solid var(--border); border-radius: 20px; padding: 2rem; box-shadow: 0 10px 30px rgba(28,43,30,0.05); }
      header { display: flex; align-items: center; gap: 1rem; border-bottom: 1px solid var(--border); padding-bottom: 1.25rem; margin-bottom: 1.25rem; }
      header img { width: 56px; height: 56px; border-radius: 14px; border: 1px solid var(--border); }
      h1 { margin: 0; font-size: 1.45rem; }
      .sub { margin: 0.2rem 0 0; font-size: 0.9rem; color: var(--muted); }
      .grid { display: grid; gap: 0.75rem; margin: 1.25rem 0; }
      .row { display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 0.75rem 1rem; border-radius: 12px; background: #f8fbf6; border: 1px solid var(--border); font-size: 0.92rem; }
      code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.85rem; color: var(--accent); }
      a { color: var(--honey); font-weight: 600; text-decoration: none; }
      a:hover { text-decoration: underline; }
      footer { margin-top: 1.5rem; padding-top: 1rem; border-top: 1px solid var(--border); font-size: 0.85rem; color: var(--muted); display: flex; flex-wrap: wrap; gap: 0.75rem; justify-content: space-between; }
    </style>
  </head>
  <body>
    <main>
      <header>
        <img src="/icon.png" alt="MeadowBee emblem" width="56" height="56" />
        <div>
          <h1>MeadowBee Spelling Coach — MCP Server</h1>
          <p class="sub">Beuk Studio · v${safeVersion} · ${modeLabel}</p>
        </div>
      </header>
      <p>
        Free, non-commercial Model Context Protocol (MCP) server for MeadowBee Spelling Bee practice,
        no-spoiler quizzes with clues &amp; Memory Tricks, printable study sheets, and the free 12-sticker pack.
      </p>
      <div class="grid">
        <div class="row"><span>MCP Streamable HTTP Endpoint</span><code>POST /mcp</code></div>
        <div class="row"><span>Health Check</span><a href="/health">GET /health</a></div>
        <div class="row"><span>Privacy Policy</span><a href="/privacy">GET /privacy</a></div>
        <div class="row"><span>Connector Icon (512×512 PNG)</span><a href="/icon.png">GET /icon.png</a></div>
      </div>
      <footer>
        <span><a href="${MEADOWBEE_LINKS.liveApp}" rel="noopener noreferrer">Launch MeadowBee App</a> · <a href="${MEADOWBEE_LINKS.freeStickerPack}" rel="noopener noreferrer">Free 12-Sticker Pack</a></span>
        <span>MIT Licensed</span>
      </footer>
    </main>
  </body>
</html>`);
      return;
    }

    res.json({
      name: 'MeadowBee Spelling Coach (MCP Server)',
      studio: 'Beuk Studio',
      version: SERVER_VERSION,
      mode: publicOnly ? 'public-only' : 'full',
      nonCommercial: true,
      description: publicOnly
        ? 'Free, zero-login Model Context Protocol server for MeadowBee Spelling Bee practice, clues, printable study sheets, and the free 12-sticker pack.'
        : 'Model Context Protocol server for MeadowBee Spelling Bee practice, study sheets, free 12-sticker pack, and optional parent family sync.',
      endpoints: {
        mcp: `${publicBaseUrl}/mcp`,
        health: `${publicBaseUrl}/health`,
        privacy: `${publicBaseUrl}/privacy`,
        icon: `${publicBaseUrl}/icon.png`,
        oauthProtectedResource: `${publicBaseUrl}/.well-known/oauth-protected-resource`,
      },
      links: MEADOWBEE_LINKS,
    });
  });

  // RFC 9728: OAuth 2.0 Protected Resource Metadata
  app.get('/.well-known/oauth-protected-resource', (_req: Request, res: Response) => {
    const authServers = !publicOnly && oauthIssuer ? [oauthIssuer] : [];
    res.json({
      resource: `${publicBaseUrl}/mcp`,
      authorization_servers: authServers,
      bearer_methods_supported: publicOnly ? [] : ['header'],
      scopes_supported: publicOnly ? ['spelling:read'] : ['spelling:read', 'family:read', 'family:write'],
      resource_documentation: `${publicBaseUrl}/privacy`,
    });
  });

  // RFC 8414: OAuth Authorization Server Discovery (when external OAuth issuer is configured)
  app.get('/.well-known/oauth-authorization-server', (_req: Request, res: Response) => {
    if (publicOnly || !oauthIssuer) {
      res.json({
        issuer: publicBaseUrl,
        code_challenge_methods_supported: ['S256'],
        grant_types_supported: ['authorization_code', 'refresh_token'],
        response_types_supported: ['code'],
        scopes_supported: publicOnly ? ['spelling:read'] : ['spelling:read', 'family:read', 'family:write'],
        note: 'MeadowBee public spelling tools work with zero login or OAuth.',
      });
      return;
    }
    res.redirect(302, `${oauthIssuer.replace(/\/+$/, '')}/.well-known/oauth-authorization-server`);
  });

  const mcpRateLimiter = createPerIpRateLimiter(rateLimitMax, rateLimitWindowMs);

  // Stateless Streamable HTTP MCP Endpoint (scales to zero cleanly on Google Cloud Run)
  app.post('/mcp', mcpRateLimiter, async (req: Request, res: Response) => {
    const authFromHeader = publicOnly ? undefined : extractAuthFromRequest(req);
    const server = createMeadowBeeMcpServer({
      auth: authFromHeader,
      publicOnly,
    });
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    res.on('close', () => {
      void transport.close();
      void server.close();
    });

    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (err) {
      console.error('MeadowBee MCP HTTP error:', err);
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: '2.0',
          error: {
            code: -32603,
            message: 'Internal MeadowBee MCP server error',
          },
          id: null,
        });
      }
    }
  });

  // Stateless server returns 405 on GET/DELETE /mcp per MCP Streamable HTTP spec
  app.get('/mcp', (_req: Request, res: Response) => {
    res.status(405).json({
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: 'Method not allowed. Send JSON-RPC requests via POST /mcp.',
      },
      id: null,
    });
  });

  app.delete('/mcp', (_req: Request, res: Response) => {
    res.status(405).json({
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: 'Stateless MCP server does not hold persistent sessions.',
      },
      id: null,
    });
  });

  return app;
}

export async function startMeadowBeeHttpServer(options: HttpServerOptions = {}) {
  const port = options.port ?? Number(process.env.PORT || 3333);
  const host = options.host ?? process.env.HOST ?? '0.0.0.0';
  const app = createMeadowBeeHttpApp({ ...options, port, host });
  const publicOnly = options.publicOnly ?? isPublicOnlyEnv();

  return new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const listener = app.listen(port, host, () => {
      console.error(
        `MeadowBee MCP Streamable HTTP server listening on http://${host}:${port}/mcp (${publicOnly ? 'public-only 6-tool mode' : 'full 13-tool mode'})`
      );
      resolve(listener);
    });
  });
}
