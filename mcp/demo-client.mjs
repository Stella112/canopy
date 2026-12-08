// Demonstrates real MCP tool calls: starts server.mjs over stdio with the official MCP client and calls each tool.
// Run: node demo-client.mjs > demo-output.txt
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { readFileSync } from "node:fs";

const here = path.dirname(fileURLToPath(import.meta.url));
const transport = new StdioClientTransport({ command: process.execPath, args: [path.join(here, "server.mjs")], stderr: "pipe" });
const client = new Client({ name: "canopy-demo-client", version: "0.1.0" });
await client.connect(transport);
transport.stderr?.on("data", (d) => { if (/Error|429/.test(String(d))) process.stderr.write(String(d)); });

const { tools } = await client.listTools();
console.log(`tools/list → ${tools.length} tools: ${tools.map((t) => t.name).join(", ")}`);

const call = async (name, args) => {
  const r = await client.callTool({ name, arguments: args }, undefined, { timeout: 180000 });
  const text = r.content?.[0]?.text ?? "";
  console.log(`\n### tools/call ${name} ${JSON.stringify(args)}${r.isError ? "  [isError]" : ""}\n${text.slice(0, 900)}${text.length > 900 ? "\n…(truncated)" : ""}`);
  return text;
};

const econ = JSON.parse(await call("economy_markets", { country: "GB" }));
const settled = econ.find((e) => e.status === "RESOLVED");
if (settled) await call("verify_settlement", { address: settled.pmMarket });
await call("search_markets", { query: "gold", includeExternal: false });
await call("search_markets", { query: "Fed", externalCategory: "Economy" });
const open = JSON.parse(await call("list_native_markets", { status: "OPEN", feedKey: "SOL" }));
if (open[0]) await call("quote_market", { pmMarket: open[0].pmMarket, side: "YES", amountUsdc: 10 });
await call("quote_protection", { feedKey: "SOL", exposureUsd: 1000, fearedPrice: 55, hurtsWhen: "falls" });
await call("exposure_calculator", { kind: "fuel", unitsPerMonth: 1000, pricePerUnit: 1000, increasePct: 10 });
await call("exposure_calculator", { kind: "inflation", monthlySpend: 2000, increasePct: 3.6 });
await call("country_profile", { country: "NG" });
await call("analyze_perp", { side: "L", size: 2, entry: 3780, price: 3776, liq: 3600 });
await call("phoenix_markets", { symbols: ["GOLD", "SOL"] });
await call("smart_cover", { feedKey: "SOL", direction: "BELOW", payPerRungUsdc: 5 });
await call("portfolio", { wallet: "2JQ384mtZ2uxWxFdWwV3J1dVpJwKBmwGHqJXE8Bg2qEK" });

await call("market_opinions", { pmMarket: "2YYJFqBuktGNniVPwHCXSQyGiaxjA8GC3WJhdTA6Hxde" });
await call("market_health", { pmMarket: "8fAEyqSWq4ZBoa6vjDkfz1RVMrtNa3Noh8BqJbukvorW" });
await call("verify_settlement_receipt", { market: "GKcejHjryTydSei4pp8nBKGbVzswFvGhDaMZf9bBPRt2" });
await call("verify_settlement_receipt", { receipt: JSON.stringify((() => { const r = JSON.parse(readFileSync(new URL("../app/public/shield/receipts.json", import.meta.url))); const x = r[0]; x.body.publishedValue = "3.4%"; return x; })()) });

await client.close();
