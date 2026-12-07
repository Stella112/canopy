// Settlement keeper (Path A). It only TRIGGERS resolution: the canopy_cover program checks the Pyth update
// against the market's stored rule and decides the outcome. The keeper cannot choose a price.
//  - OPEN & expired & push publish_time >= expiry  → send `resolve` (program rejects if outside window / low confidence)
//  - OPEN & now > expiry + window                  → send `mark_unresolved` (escalate to human)
// Usage: KEEPER_KEYPAIR=... node keeper/resolver.mjs [--once]
import { PublicKey } from "@solana/web3.js";
import { connection, loadKeypair, log, sleep, fetchCoverMarkets, FEEDS, decodePriceUpdateV2, ixResolve, ixMarkUnresolved, send } from "../scripts/lib/canopy.mjs";

const once = process.argv.includes("--once");
const conn = connection();
const keeper = loadKeypair(process.env.KEEPER_KEYPAIR);
const pushFor = (feedId) => FEEDS.find((f) => f.feedId.toLowerCase() === feedId.toLowerCase() && f.pushAccount);

export async function tick() {
  const now = Math.floor(Date.now() / 1000);
  const open = (await fetchCoverMarkets(conn)).filter((m) => m.statusName === "OPEN" && m.expiry <= now);
  for (const m of open) {
    const f = pushFor(m.feedId);
    if (!f) { log(`market ${m.pmMarket.toBase58()}: no devnet push account for feed ${m.feedId}`); continue; }
    if (now > m.expiry + m.windowSecs) {
      await send(conn, [keeper], [ixMarkUnresolved(m.address)], `mark_unresolved ${m.label}`).catch(() => {});
      continue;
    }
    const pu = decodePriceUpdateV2((await conn.getAccountInfo(new PublicKey(f.pushAccount))).data, f.feedId);
    if (pu.publishTime < m.expiry) { log(`${m.label}: waiting for a Pyth update at/after expiry (latest ${pu.publishTime} < ${m.expiry})`); continue; }
    await send(conn, [keeper], [ixResolve(m.pmMarket, new PublicKey(f.pushAccount))], `resolve ${m.label}`).catch(() => {});
  }
  return open.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  log("keeper", keeper.publicKey.toBase58(), once ? "(once)" : "(loop every 10s)");
  do { try { await tick(); } catch (e) { console.error("tick error:", e.message); } if (!once) await sleep(10_000); } while (!once);
}
