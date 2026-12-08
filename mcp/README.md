# Canopy MCP server (read-only, devnet)

An MCP server that lets Claude, or any MCP-compatible agent, read Canopy: native and external prediction markets, country economic markets, exposure maths, protection quotes, perp analysis, portfolios and settlement evidence. It is built on the [Canopy SDK](../sdk/README.md), so it runs the same code as the app.

- **Status:** built and tested locally over stdio with the official MCP client. The real run is in `demo-output.txt` (16 tools listed, 18 calls, 0 errors). Not published to npm.
- **Read-only:** no tool signs or sends a transaction, holds a private key, or trades. Buying and claiming happen in the Canopy app with the user's own wallet.
- **Network:** Solana devnet, test-USDC, seeded demo liquidity. External markets (Jupiter/Polymarket) and Phoenix data are read-only and never presented as Canopy markets.

## Tools
| Tool | Purpose |
|---|---|
| `search_markets` | Text search over native (price + economy) and external markets, kept separate |
| `list_native_markets` | Pyth-settled price markets (filter by status, feed) |
| `get_market` | One market with its settlement rule |
| `quote_market` | Live pm-AMM quote (simulated buy transaction) |
| `economy_markets` | Official-data markets by country (Canopy Economy) |
| `country_profile` | Local risks, official sources, availability flags (no prices) |
| `exposure_calculator` | Fuel or inflation exposure from the user's own numbers |
| `quote_protection` | Loss at a feared price → cheapest open market that pays there, quoted live |
| `smart_cover` | Ladder of markets at stepped strikes, each quoted |
| `analyze_perp` | Distance to liquidation, payoff at expiry, a wallet's Phoenix positions |
| `phoenix_markets` | Phoenix perp market data (mainnet, read-only) |
| `portfolio` | A wallet's Canopy positions and claimable flags |
| `market_opinions` | Free community YES/NO opinions (sentiment, not price or volume) |
| `verify_settlement_receipt` | Canopy Shield: verify an ML-DSA-65 signed settlement receipt (by market or pasted JSON) against the trusted key |
| `verify_settlement` | Economy: re-apply the rule and recompute the evidence hash. Price: Pyth price and publish time at settlement |

## Run

```bash
cd app && npm install
cd ../sdk && npm install && npm run build
cd ../mcp && npm install
node demo-client.mjs          # starts server.mjs over stdio and calls every tool
```

Optional environment: `CANOPY_RPC_URL` (default public devnet RPC) and `CANOPY_API_BASE` (default `https://canopy-six-ochre.vercel.app`).

## Connect to Claude Code
From https://code.claude.com/docs/en/mcp (local stdio server; options go before the name, the server command after `--`):

```bash
claude mcp add --transport stdio canopy -- node "/absolute/path/to/canopy/mcp/server.mjs"
# with a custom RPC:
claude mcp add --transport stdio --env CANOPY_RPC_URL=https://your-devnet-rpc canopy -- node "/absolute/path/to/canopy/mcp/server.mjs"
```

Or a project-scoped `.mcp.json`:

```json
{ "mcpServers": { "canopy": { "command": "node", "args": ["/absolute/path/to/canopy/mcp/server.mjs"] } } }
```

## Connect to Claude Desktop
From https://modelcontextprotocol.io/docs/develop/connect-local-servers. Edit `claude_desktop_config.json`, then fully quit and restart Claude Desktop. The file is at `%APPDATA%\Claude\` on Windows and `~/Library/Application Support/Claude/` on macOS.

```json
{ "mcpServers": { "canopy": { "command": "node", "args": ["C:\\path\\to\\canopy\\mcp\\server.mjs"] } } }
```

Then ask, for example: "Which Canopy economy markets exist for the UK, and was the October CPI market settled correctly?" or "I hold 1,000 USD of SOL and fear 55. What would cover cost?"
