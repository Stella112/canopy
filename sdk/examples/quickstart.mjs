// Run: npm run build && node examples/quickstart.mjs
// Read-only calls against Solana devnet and the Canopy API. Nothing is signed or sent.
import { createCanopy } from "../dist/index.mjs";

const canopy = createCanopy(); // optional: { rpcUrl, apiBase }
const show = (title, v) => console.log(`\n## ${title}\n` + JSON.stringify(v, null, 2).slice(0, 1200));

const open = await canopy.listNativeMarkets({ status: "OPEN" });
show(`Open native price markets (${open.length}) — first 2`, open.slice(0, 2));

if (open[0]) show("Live pm-AMM quote: 10 test-USDC of YES", await canopy.quote(open[0].pmMarket, "YES", 10));

const econ = await canopy.listEconomyMarkets();
show(`Economy markets (${econ.length})`, econ.map((e) => ({ question: e.question, status: e.status, attested: e.attestedValue })));

const settled = econ.find((e) => e.status === "RESOLVED");
if (settled) show("Verify economy settlement evidence", await canopy.verifySettlement(settled.pmMarket));

show("Fuel exposure: 1000 litres × 1,000 per litre, +10%", canopy.fuelExposure(1000, 1000, 10));
show("Inflation exposure: 500,000/month at 3.6%", canopy.inflationExposure(500000, 3.6));
show("Smart Cover ladder: XAU below", await canopy.smartCover("XAU", "BELOW", 5));
show("Perp analysis: long 2 GOLD @ 3,780, liq 3,600", canopy.analyzePerp({ side: "L", size: 2, entry: 3780, price: 3776, liq: 3600 }));
const px = await canopy.phoenixMarkets(["GOLD"]);
show("Phoenix GOLD market (mainnet, read-only)", px);
const ext = await canopy.externalMarkets("Economy");
show("External markets via Jupiter (read-only) — first 2", { source: ext.source, unavailable: ext.unavailable, events: (ext.events ?? []).slice(0, 2) });
