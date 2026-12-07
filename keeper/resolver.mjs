// Settlement keeper (Path A). It only TRIGGERS resolution: the canopy_cover program checks the Pyth update
// against the market's stored rule and decides the outcome. The keeper cannot choose a price.
//  - OPEN & expired & push publish_time >= expiry  → send `resolve` (program rejects if outside window / low confidence)
//  - OPEN & now > expiry + window                  → send `mark_unresolved` (escalate to human)
//  - Pool HOLDING a position in a settled market   → send pool `claim` (permissionless: the payout can only go to
//    that pool's own vault; the keeper just saves members a click)
// Usage: KEEPER_KEYPAIR=... node keeper/resolver.mjs [--once]
import { PublicKey } from "@solana/web3.js";
import {
  connection, loadKeypair, log, sleep, fetchCoverMarkets, FEEDS, decodePriceUpdateV2, ixResolve, ixMarkUnresolved, send,
  fetchPools, ixPoolClaim, pdasFromMarket,
} from "../scripts/lib/canopy.mjs";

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
  await claimPools();
  return open.length;
}

/** Claim payouts into pools whose position market has settled (RESOLVED or ADMIN_RESOLVED). */
export async function claimPools() {
  const settled = new Set((await fetchCoverMarkets(conn)).filter((m) => m.statusName === "RESOLVED" || m.statusName === "ADMIN_RESOLVED").map((m) => m.pmMarket.toBase58()));
  for (const p of await fetchPools(conn)) {
    if (p.stateName !== "HOLDING" || !settled.has(p.positionMarket.toBase58())) continue;
    await send(conn, [keeper], [ixPoolClaim(p.address, p.collateralMint, pdasFromMarket(p.positionMarket))], `pool claim "${p.name}" (${p.address.toBase58()})`).catch(() => {});
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  log("keeper", keeper.publicKey.toBase58(), once ? "(once)" : "(loop every 10s)");
  do { try { await tick(); } catch (e) { console.error("tick error:", e.message); } if (!once) await sleep(10_000); } while (!once);
}
