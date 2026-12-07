// S2: list candidate feeds from Hermes' own catalogue (official endpoint per
// @pythnetwork/hermes-client README:26,93) and print their latest prices.
import { HermesClient } from "@pythnetwork/hermes-client";
const hermes = new HermesClient(process.env.HERMES_URL ?? "https://hermes.pyth.network", {});

const searches = [
  { query: "SOL/USD", assetType: "crypto" },
  { query: "BTC/USD", assetType: "crypto" },
  { query: "WTI", assetType: "commodities" },
  { query: "BRENT", assetType: "commodities" },
  { query: "OIL", assetType: "commodities" },
  { query: "XAU", assetType: "metal" },
  { query: "EUR/USD", assetType: "fx" },
  { query: "NGN", assetType: "fx" },
];
const found = [];
for (const s of searches) {
  const feeds = await hermes.getPriceFeeds(s);
  console.log(`\n### getPriceFeeds(${JSON.stringify(s)}) → ${feeds.length} result(s)`);
  for (const f of feeds.slice(0, 25)) {
    const a = f.attributes;
    console.log(`0x${f.id}  ${a.symbol}  | ${a.description ?? ""} | generic=${a.generic_symbol ?? ""} schedule=${a.schedule ?? ""}`);
    found.push(f);
  }
}
const pick = (process.env.IDS ?? "").split(",").filter(Boolean);
if (pick.length) {
  const upd = await hermes.getLatestPriceUpdates(pick, { parsed: true });
  const now = Math.floor(Date.now() / 1000);
  console.log(`\n### getLatestPriceUpdates (local unix now ${now})`);
  for (const p of upd.parsed) {
    const px = Number(p.price.price) * 10 ** p.price.expo, conf = Number(p.price.conf) * 10 ** p.price.expo;
    console.log(`0x${p.id} price=${p.price.price} conf=${p.price.conf} expo=${p.price.expo} → ${px} ± ${conf} (conf/price ${(conf / px * 100).toFixed(4)}%) publish_time=${p.price.publish_time} age=${now - p.price.publish_time}s`);
  }
  console.log(`binary update payload: ${upd.binary.encoding}, ${upd.binary.data.length} item(s), ${upd.binary.data[0].length} chars`);
}
