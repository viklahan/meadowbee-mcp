#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createMeadowBeeMcpServer, isPublicOnlyEnv } from './server.js';
import { startMeadowBeeHttpServer } from './httpServer.js';

function parseArgs(argv: string[]): { mode: 'stdio' | 'http'; port?: number; publicOnly: boolean } {
  let mode: 'stdio' | 'http' = process.env.MCP_TRANSPORT === 'http' ? 'http' : 'stdio';
  let port: number | undefined;
  let publicOnly = isPublicOnlyEnv();

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--http') mode = 'http';
    else if (arg === '--stdio') mode = 'stdio';
    else if (arg === '--public-only') publicOnly = true;
    else if (arg === '--port' && argv[i + 1]) {
      const parsed = Number(argv[i + 1]);
      if (Number.isInteger(parsed) && parsed > 0 && parsed < 65536) {
        port = parsed;
      }
      i++;
    }
  }
  return { mode, port, publicOnly };
}

async function main() {
  const { mode, port, publicOnly } = parseArgs(process.argv.slice(2));

  if (mode === 'http') {
    await startMeadowBeeHttpServer({ port, publicOnly });
    return;
  }

  const server = createMeadowBeeMcpServer({ publicOnly });
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(
    `MeadowBee MCP server running on stdio transport (${publicOnly ? 'public-only 6-tool mode' : 'full 12-tool mode'}).`
  );
}

main().catch((err) => {
  console.error('Fatal error starting MeadowBee MCP server:', err);
  process.exit(1);
});
