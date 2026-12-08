import Link from "next/link";

export const metadata = { title: "Connect your AI" };

const TOOLS = [
  ["search_markets", "Native and external markets, kept separate"],
  ["quote_market", "Live pm-AMM quote from a simulated buy"],
  ["economy_markets", "Official-data markets by country"],
  ["quote_protection", "Loss at a feared price → the market that pays there"],
  ["smart_cover", "A ladder of strikes, each quoted"],
  ["analyze_perp", "Distance to liquidation and payoff with cover"],
  ["market_health", "Liquidity, trades, volume and price impact"],
  ["verify_settlement_receipt", "Check a post-quantum signed settlement receipt"],
  ["verify_settlement", "Re-check how a market was settled"],
];

const CLAUDE_CODE = `claude mcp add --transport stdio canopy -- node "/absolute/path/to/canopy/mcp/server.mjs"`;
const DESKTOP = `{ "mcpServers": { "canopy": { "command": "node", "args": ["/absolute/path/to/canopy/mcp/server.mjs"] } } }`;
const RUN = `git clone https://github.com/Stella112/canopy
cd canopy/app && npm install
cd ../sdk && npm install && npm run build
cd ../mcp && npm install`;

function Code({ children }: { children: string }) {
  return <pre className="mt-2 overflow-x-auto rounded-lg border border-stone-200 bg-stone-50 p-3 font-mono text-xs leading-relaxed text-stone-800">{children}</pre>;
}

export default function Connect() {
  return (
    <div className="space-y-14">
      <section className="pt-4 md:pt-8">
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-mint">Canopy MCP · SDK</p>
        <h1 className="mt-4 max-w-3xl text-3xl font-semibold leading-[1.05] tracking-tight lg:text-5xl">Give your AI access to the world&apos;s markets.</h1>
        <p className="mt-5 max-w-2xl text-lg text-stone-600">
          Ask your assistant which markets exist, what your exposure costs to protect, or whether a market settled correctly. It reads the
          same live devnet data as this app.
        </p>
        <div className="mt-6 flex flex-wrap gap-2 text-xs">
          <span className="rounded-full border border-stone-300 px-3 py-1 text-stone-600">16 read-only tools</span>
          <span className="rounded-full border border-stone-300 px-3 py-1 text-stone-600">No keys, no signing, no trading</span>
          <span className="rounded-full border border-stone-300 px-3 py-1 text-stone-600">Runs on your machine (stdio)</span>
        </div>
      </section>

      <section>
        <h2 className="text-2xl font-semibold">What your AI can do</h2>
        <ul className="mt-5 grid gap-px overflow-hidden rounded-xl border border-stone-200 bg-stone-200 sm:grid-cols-2">
          {TOOLS.map(([n, d]) => (
            <li key={n} className="bg-canvas p-4">
              <p className="font-mono text-sm text-mint">{n}</p>
              <p className="mt-1 text-sm text-stone-500">{d}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-stone-500">Plus list_native_markets, get_market, country_profile, exposure_calculator, phoenix_markets, portfolio and market_opinions.</p>
      </section>

      <section className="grid gap-10 md:grid-cols-2">
        <div>
          <p className="font-mono text-xs text-mint">01</p>
          <h3 className="mt-2 text-lg font-semibold">Get the server</h3>
          <p className="mt-1 text-sm text-stone-500">Node.js 20+.</p>
          <Code>{RUN}</Code>
        </div>
        <div>
          <p className="font-mono text-xs text-mint">02</p>
          <h3 className="mt-2 text-lg font-semibold">Add it to your client</h3>
          <p className="mt-1 text-sm text-stone-500">Claude Code:</p>
          <Code>{CLAUDE_CODE}</Code>
          <p className="mt-4 text-sm text-stone-500">Claude Desktop (<span className="font-mono">claude_desktop_config.json</span>, then restart):</p>
          <Code>{DESKTOP}</Code>
        </div>
      </section>

      <section className="border-t border-stone-200 pt-8 text-sm text-stone-500">
        <h2 className="text-lg font-semibold text-ivory">What has been tested</h2>
        <p className="mt-2 max-w-3xl">
          The server is tested end to end with the official MCP TypeScript client over stdio: 16 tools listed, 18 calls against devnet and the
          live API, 0 errors (<span className="font-mono">mcp/demo-output.txt</span>). The Claude Code and Claude Desktop settings above follow those
          clients&apos; official MCP documentation. Other clients are not listed because we have not tested them. Not published to npm; not hosted.
        </p>
        <p className="mt-3">
          Developers can use the same functions directly through the read-only TypeScript SDK (<span className="font-mono">sdk/</span>).{" "}
          <a href="https://github.com/Stella112/canopy/tree/main/mcp" className="font-medium text-mint underline" target="_blank" rel="noreferrer">Read the MCP docs on GitHub ↗</a>{" "}
          · <Link href="/explore" className="font-medium text-mint underline">Back to markets</Link>
        </p>
      </section>
    </div>
  );
}
