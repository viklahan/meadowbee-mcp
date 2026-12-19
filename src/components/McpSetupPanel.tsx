import React, { useState } from 'react';
import { Check, Copy, Plug, ShieldCheck, Terminal } from 'lucide-react';
import { asmrAudio } from '../utils/asmrAudio';

type ClientId = 'claude' | 'chatgpt' | 'cursor' | 'gemini';

const CLIENT_CONFIGS: Record<
  ClientId,
  {
    label: string;
    transportNote: string;
    steps: string[];
    snippetTitle: string;
    snippet: string;
  }
> = {
  claude: {
    label: 'Claude',
    transportNote: 'Free claude.ai Connector (Zero-Login) + Claude Desktop (.mcpb)',
    steps: [
      'One-Click Claude Desktop (.mcpb): run `npm run pack:mcpb` in meadowbee-mcp (or download the .mcpb release) and double-click to install—leave optional Firebase fields blank for instant public mode.',
      'Free claude.ai Web & Mobile Connector: deploy to Google Cloud Run free tier (`./scripts/deploy-cloud-run.sh <project>`) with MCP_PUBLIC_ONLY=true (6 zero-login read-only tools + live /privacy & /icon.png) and paste docs/CLAUDE_SUBMISSION_PACK.md into claude.ai/directory/manage.',
      'Or paste the JSON snippet above into claude_desktop_config.json to run locally over stdio.',
    ],
    snippetTitle: 'claude_desktop_config.json (or .mcpb one-click bundle)',
    snippet: JSON.stringify(
      {
        mcpServers: {
          meadowbee: {
            command: 'npx',
            args: ['-y', 'meadowbee-mcp'],
          },
        },
      },
      null,
      2
    ),
  },
  chatgpt: {
    label: 'ChatGPT',
    transportNote: 'Remote Streamable HTTP Custom Connector',
    steps: [
      'Deploy the standalone meadowbee-mcp repo (Dockerfile included for Cloud Run, Render, or Fly.io).',
      'In ChatGPT Settings → Connectors, choose Add custom MCP server and enter your public HTTPS /mcp URL.',
    ],
    snippetTitle: 'Remote Connector URL',
    snippet: 'https://<your-deployed-meadowbee-mcp-host>/mcp',
  },
  cursor: {
    label: 'Cursor / VS Code',
    transportNote: 'Local stdio MCP Server',
    steps: [
      'Add this block to .cursor/mcp.json (Cursor) or .vscode/mcp.json (VS Code).',
      'Reload the editor to unlock all 12 MeadowBee spelling coach, study sheet, and family tools.',
    ],
    snippetTitle: '.cursor/mcp.json',
    snippet: JSON.stringify(
      {
        mcpServers: {
          meadowbee: {
            command: 'npx',
            args: ['-y', 'meadowbee-mcp'],
          },
        },
      },
      null,
      2
    ),
  },
  gemini: {
    label: 'Gemini CLI',
    transportNote: 'Local stdio MCP Server',
    steps: [
      'Add the MeadowBee server entry to ~/.gemini/settings.json.',
      'Ask Gemini to run a no-spoiler MeadowBee Spelling Bee round or generate a weekly study sheet!',
    ],
    snippetTitle: '~/.gemini/settings.json',
    snippet: JSON.stringify(
      {
        mcpServers: {
          meadowbee: {
            command: 'npx',
            args: ['-y', 'meadowbee-mcp'],
          },
        },
      },
      null,
      2
    ),
  },
};

export const McpSetupPanel: React.FC = () => {
  const [client, setClient] = useState<ClientId>('claude');
  const [copied, setCopied] = useState(false);

  const active = CLIENT_CONFIGS[client];

  const handleCopy = async () => {
    asmrAudio.playWoodTap(2);
    try {
      await navigator.clipboard.writeText(active.snippet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be restricted in some embedded contexts
    }
  };

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] space-y-2">
        <div className="flex items-center gap-2 text-sm font-display font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
          <Plug className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
          <span>Connect MeadowBee to Claude, ChatGPT &amp; Other AI Models</span>
        </div>
        <p className="text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
          MeadowBee ships with a standalone Model Context Protocol plugin (<code>meadowbee-mcp</code>) supporting 12
          tools: no-spoiler Bee Judge quizzes, Word of the Day, printable study sheets, the Free 12-Sticker Pack, and
          optional parent-linked custom word lists &amp; Family Wishes.
        </p>
        <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8] flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span>12 Annotated Tools</span>
          <span aria-hidden="true">·</span>
          <span>Local stdio + Remote Streamable HTTP</span>
          <span aria-hidden="true">·</span>
          <span>Works out of the box with zero login</span>
        </div>
      </div>

      {/* Client Selector Tabs */}
      <div className="space-y-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234]">
          {(Object.keys(CLIENT_CONFIGS) as ClientId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                asmrAudio.playWoodTap(2);
                setClient(id);
                setCopied(false);
              }}
              className={`px-3 py-2 min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                client === id
                  ? 'bg-white dark:bg-[#18251C] text-[#1C2B1E] dark:text-[#F2F7F0] shadow-xs'
                  : 'text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]'
              }`}
            >
              {CLIENT_CONFIGS[id].label}
            </button>
          ))}
        </div>

        <div className="p-4 rounded-2xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-display font-bold text-[#1C2B1E] dark:text-[#F2F7F0] flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-[#C27A0A] dark:text-[#F5B82E]" />
                <span>{active.snippetTitle}</span>
              </div>
              <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">{active.transportNote}</div>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FEF5DF] dark:hover:bg-[#2E2514] cursor-pointer transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#C27A0A] dark:text-[#F5B82E]" />
                  <span>Copy Config</span>
                </>
              )}
            </button>
          </div>

          <pre className="p-3 rounded-xl bg-[#1C2B1E] text-[#E8F5EC] text-[11px] font-mono overflow-x-auto leading-relaxed">
            <code>{active.snippet}</code>
          </pre>

          <ol className="list-decimal list-inside space-y-1 text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
            {active.steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-[#E8F5EC]/75 dark:bg-[#152E21]/80 border border-[#C6E5D0] dark:border-[#28543C] flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80] shrink-0 mt-0.5" />
        <p className="text-xs text-[#1C2B1E] dark:text-[#F2F7F0] leading-relaxed">
          <strong>Family Privacy First:</strong> Public spelling quizzes, study sheets, and free stickers work without
          linking any account. Optional parent sync uses your own Firebase authentication and MeadowBee&apos;s strict
          owner-only Firestore rules—never sharing family progress with other users.
        </p>
      </div>
    </div>
  );
};
