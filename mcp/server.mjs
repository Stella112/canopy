#!/usr/bin/env node
// Canopy MCP server (stdio). Read-only: every tool reads Solana devnet or public APIs through the Canopy SDK.
// No tool signs, sends, or holds a private key. No trading.
// stdout carries the JSON-RPC stream: send any library console.log output to stderr instead.
console.log = (...a) => console.error(...a);
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { createCanopy } from "../sdk/dist/index.mjs";

const canopy = createCanopy({ rpcUrl: process.env.CANOPY_RPC_URL, apiBase: process.env.CANOPY_API_BASE });
const server = new McpServer({ name: "canopy", version: "0.1.0" });

const RO = { readOnlyHint: true, openWorldHint: true };
const ok = (v) => ({ content: [{ type: "text", text: JSON.stringify(v, null, 2) }] });
const wrap = (fn) => async (args) => {
  try { return ok(await fn(args ?? {})); }
  catch (e) { return { isError: true, content: [{ type: "text", text: `Error: ${e?.message ?? e}` }] }; }
};
const NOTE = "Canopy runs on Solana devnet with test-USDC and seeded demo liquidity. Prices are market prices, not reliable probabilities.";

server.registerTool("search_markets", {
  title: "Search prediction markets",
  description: `Search Canopy's native markets (Pyth price markets and official-data economy markets) and external read-only markets (Jupiter/Polymarket) by text. ${NOTE} External markets are not Canopy markets and trade only on their own venue.`,
  inputSchema: { query: z.string().describe("Text such as 'gold', 'CPI', 'United Kingdom', 'Fed'"), includeExternal: z.boolean().optional(), externalCategory: z.enum(["Trending", "AI", "Technology", "Economy", "Crypto", "Culture", "World"]).optional() },
  annotations: RO,
}, wrap(({ query, includeExternal, externalCategory }) => canopy.searchMarkets(query, { includeExternal, category: externalCategory })));

server.registerTool("list_native_markets", {
  title: "List Canopy price markets",
  description: `List Canopy's Pyth-settled price markets on devnet. ${NOTE}`,
  inputSchema: { status: z.enum(["OPEN", "RESOLVED", "UNRESOLVED"]).optional(), feedKey: z.enum(["SOL", "BTC", "XAU", "EURUSD", "BRENT"]).optional() },
  annotations: RO,
}, wrap((a) => canopy.listNativeMarkets(a)));

server.registerTool("get_market", {
  title: "Market details",
  description: "Details of one Canopy market (price or economy) by its Cover-market or pm-AMM market address, including the settlement rule.",
  inputSchema: { address: z.string() },
  annotations: RO,
}, wrap(({ address }) => canopy.getMarket(address)));

server.registerTool("quote_market", {
  title: "Live pm-AMM quote",
  description: `Quote buying YES or NO on a Canopy market by simulating the exact transaction on devnet (no formula). ${NOTE}`,
  inputSchema: { pmMarket: z.string().describe("pm-AMM market address"), side: z.enum(["YES", "NO"]), amountUsdc: z.number().positive().max(1000) },
  annotations: RO,
}, wrap(({ pmMarket, side, amountUsdc }) => canopy.quote(pmMarket, side, amountUsdc)));

server.registerTool("economy_markets", {
  title: "Country economic markets",
  description: "Canopy Economy markets (inflation, rates) settled from official statistics, optionally for one country (ISO code: NG, GH, KE, GB, NL, US, AR, TR). Trust assumption: Canopy's attester key submits the published figure; no dispute window.",
  inputSchema: { country: z.string().length(2).optional() },
  annotations: RO,
}, wrap(({ country }) => canopy.listEconomyMarkets({ country })));

server.registerTool("country_profile", {
  title: "Country risks and sources",
  description: "Local economic risks, official statistics sources and availability flags for Canopy Local countries. Contains no prices or exchange rates.",
  inputSchema: { country: z.string().length(2).optional() },
  annotations: { readOnlyHint: true },
}, wrap(({ country }) => { const all = canopy.countries(); return country ? all.find((c) => c.code === country.toUpperCase()) ?? { error: "Unknown country" } : all; }));

server.registerTool("exposure_calculator", {
  title: "Fuel or inflation exposure",
  description: "Extra monthly and yearly cost from the user's own numbers. kind=fuel: units per month × price per unit × increase %. kind=inflation: monthly spend × inflation %. No built-in prices.",
  inputSchema: { kind: z.enum(["fuel", "inflation"]), unitsPerMonth: z.number().positive().optional(), pricePerUnit: z.number().positive().optional(), monthlySpend: z.number().positive().optional(), increasePct: z.number() },
  annotations: { readOnlyHint: true },
}, wrap((a) => a.kind === "fuel" ? canopy.fuelExposure(a.unitsPerMonth ?? 0, a.pricePerUnit ?? 0, a.increasePct) : canopy.inflationExposure(a.monthlySpend ?? 0, a.increasePct)));

server.registerTool("quote_protection", {
  title: "Quote protection",
  description: "Size and quote cover for a price exposure: loss at the feared price, then the cheapest open Canopy market that pays at that price, quoted live for a payout equal to the loss. Conditional payout market, not insurance or financial advice; pays at expiry and does not prevent earlier liquidation.",
  inputSchema: { feedKey: z.enum(["SOL", "BTC", "XAU", "EURUSD"]), exposureUsd: z.number().positive(), fearedPrice: z.number().positive(), hurtsWhen: z.enum(["falls", "rises"]) },
  annotations: RO,
}, wrap((a) => canopy.quoteProtection(a)));

server.registerTool("smart_cover", {
  title: "Smart Cover ladder",
  description: "Open markets on one feed and direction at stepped strikes, each with a live quote. Bought together, a bigger move makes more rungs pay.",
  inputSchema: { feedKey: z.enum(["SOL", "BTC", "XAU", "EURUSD"]), direction: z.enum(["BELOW", "ABOVE"]), payPerRungUsdc: z.number().positive().max(100).optional() },
  annotations: RO,
}, wrap(({ feedKey, direction, payPerRungUsdc }) => canopy.smartCover(feedKey, direction, payPerRungUsdc)));

server.registerTool("analyze_perp", {
  title: "Analyze a perp position",
  description: "Distance to liquidation for a perp position, optional payoff at expiry with a cover, and optionally the wallet's real Phoenix positions (read-only). Canopy does not place perp orders; Phoenix execution is external.",
  inputSchema: {
    side: z.enum(["L", "S"]).optional(), size: z.number().positive().optional(), entry: z.number().positive().optional(), price: z.number().positive().optional(), liq: z.number().positive().optional(),
    phoenixWallet: z.string().optional().describe("Read this wallet's Phoenix positions"),
  },
  annotations: RO,
}, wrap(async (a) => ({
  analysis: a.side && a.size && a.entry && a.price ? canopy.analyzePerp({ side: a.side, size: a.size, entry: a.entry, price: a.price, liq: a.liq }) : null,
  phoenixPositions: a.phoenixWallet ? await canopy.phoenixPositions(a.phoenixWallet) : undefined,
})));

server.registerTool("phoenix_markets", {
  title: "Phoenix perp markets",
  description: "Phoenix perp market data (mainnet, read-only): leverage, fees, funding interval.",
  inputSchema: { symbols: z.array(z.string()).optional() },
  annotations: RO,
}, wrap(({ symbols }) => canopy.phoenixMarkets(symbols)));

server.registerTool("portfolio", {
  title: "Wallet positions",
  description: "A wallet's Canopy YES/NO positions on devnet with status and whether each is claimable. Read-only; claiming happens in the app with the user's own wallet.",
  inputSchema: { wallet: z.string() },
  annotations: RO,
}, wrap(({ wallet }) => canopy.portfolio(wallet)));

server.registerTool("verify_settlement", {
  title: "Verify settlement evidence",
  description: "Check a settled market. Economy: re-applies the stored rule to the attested figure and recomputes the evidence hash. Price: the Pyth price and publish time recorded at settlement and whether it falls in the window.",
  inputSchema: { address: z.string() },
  annotations: RO,
}, wrap(({ address }) => canopy.verifySettlement(address)));

server.registerTool("market_opinions", {
  title: "Community opinions",
  description: "Free YES/NO community opinions on a Canopy market (one per wallet, latest counts). Sentiment only: not a market price and not trading volume.",
  inputSchema: { pmMarket: z.string() },
  annotations: RO,
}, wrap(({ pmMarket }) => canopy.opinions(pmMarket)));

server.registerTool("market_health", {
  title: "Market health",
  description: "Health of a Canopy pm-AMM market on devnet: liquidity deposited (Canopy seed vs other LPs), number of trades and test-USDC volume, and the AMM's own price impact for a 1 vs 100 test-USDC YES buy (simulated, no funds move).",
  inputSchema: { pmMarket: z.string() },
  annotations: RO,
}, wrap(({ pmMarket }) => canopy.marketHealth(pmMarket)));

server.registerTool("verify_settlement_receipt", {
  title: "Verify a Canopy Shield receipt",
  description: "Verify a post-quantum (ML-DSA-65) signed Canopy settlement receipt against Canopy's trusted public keys. Pass a receipt JSON, or a market address to verify its published receipt. Proves the receipt is unaltered and signed by Canopy Shield; does not prove the figure itself is correct.",
  inputSchema: { receipt: z.string().optional().describe("Receipt envelope as JSON text"), market: z.string().optional().describe("pm-AMM or Canopy market address") },
  annotations: RO,
}, wrap(async ({ receipt, market }) => {
  if (receipt) return canopy.verifyReceipt(JSON.parse(receipt));
  if (!market) return { error: "Pass receipt or market" };
  const rs = await canopy.shieldReceipts(market);
  if (!rs.length) return { error: "No published receipt for this market" };
  return rs.map((r) => ({ market: r.body.market, outcome: r.body.outcome, publishedValue: r.body.publishedValue, settlementTx: r.body.settlementTx, ...canopy.verifyReceipt(r) }));
}));

await server.connect(new StdioServerTransport());
console.error("canopy-mcp ready (stdio, read-only, devnet)");
