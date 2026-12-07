// Short-expiry end-to-end demo (CLAUDE.md §3.3): create a near-spot SOL market (~6 min), seed it, buyer buys YES
// at the simulated AMM quote, market expires, keeper triggers on-chain Pyth resolution, winning side claims.
// Works whichever way the price moves. Usage (VPS):
//   ADMIN_KEYPAIR=... BUYER_KEYPAIR=... KEEPER_KEYPAIR=... node scripts/demo-run.mjs [--feed SOL] [--duration 330] [--buy 10]
import { PublicKey, Transaction, LAMPORTS_PER_SOL, SystemProgram, sendAndConfirmTransaction } from "@solana/web3.js";
import { getOrCreateAssociatedTokenAccount, mintTo, createAssociatedTokenAccountIdempotentInstruction, getAccount, AccountLayout } from "@solana/spl-token";
import {
  CFG, connection, loadKeypair, log, sleep, fmt6, CU, pdasFromMarket, userAtas, ixMintPair, ixSwapNoToYes, ixClaimWinnings, send, fetchCoverMarkets, coverMarketPda,
} from "./lib/canopy.mjs";
import { createMarket } from "./admin/create-market.mjs";
import { tick } from "../keeper/resolver.mjs";

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const conn = connection();
const admin = loadKeypair(process.env.ADMIN_KEYPAIR);
const buyer = loadKeypair(process.env.BUYER_KEYPAIR);
const mint = new PublicKey(CFG.collateralMint);
const BUY = Number(arg("buy", 10));
const sigs = {};

// 0. buyer gets devnet SOL for fees + test-USDC
if ((await conn.getBalance(buyer.publicKey)) < 0.05 * LAMPORTS_PER_SOL) {
  await sendAndConfirmTransaction(conn, new Transaction().add(SystemProgram.transfer({ fromPubkey: admin.publicKey, toPubkey: buyer.publicKey, lamports: 0.1 * LAMPORTS_PER_SOL })), [admin]);
}
const buyerUsdc = await getOrCreateAssociatedTokenAccount(conn, admin, mint, buyer.publicKey);
await mintTo(conn, admin, mint, buyerUsdc.address, admin, BigInt(BUY * 1e6));

// 1. create near-spot market (strike = spot, BELOW) + seed liquidity
const mk = await createMarket({ feed: arg("feed", "SOL"), cmp: "BELOW", strikeBps: 0, duration: Number(arg("duration", 330)), seed: 200, window: 300, maxConfBps: 50 });
sigs.create = mk.createSig; sigs.seed = mk.seedSig;
const p = pdasFromMarket(new PublicKey(mk.market));
const atas = userAtas(buyer.publicKey, mint, p);

// 2. quote = simulate the exact buy tx (mint_pair + swap NO→YES), as in S1
const buildBuy = (minOut) => new Transaction().add(CU(),
  createAssociatedTokenAccountIdempotentInstruction(buyer.publicKey, atas.yes, buyer.publicKey, p.yesMint),
  createAssociatedTokenAccountIdempotentInstruction(buyer.publicKey, atas.no, buyer.publicKey, p.noMint),
  ixMintPair(buyer.publicKey, mint, p, atas, BUY * 1e6), ixSwapNoToYes(buyer.publicKey, p, atas, BUY * 1e6, minOut));
const simTx = buildBuy(0); simTx.feePayer = buyer.publicKey; simTx.recentBlockhash = (await conn.getLatestBlockhash()).blockhash;
const sim = await conn.simulateTransaction(simTx, [buyer], [atas.yes]);
if (sim.value.err) throw new Error("buy simulate failed: " + JSON.stringify(sim.value.err) + "\n" + (sim.value.logs ?? []).join("\n"));
const quotedYes = AccountLayout.decode(Buffer.from(sim.value.accounts[0].data[0], "base64")).amount;
log(`QUOTE: pay ${BUY} test-USDC → ${fmt6(quotedYes)} YES (pays $1 each if SOL < strike at expiry); premium ${(BUY / (Number(quotedYes) / 1e6)).toFixed(4)} per $1 payout`);
const minOut = ((quotedYes - BigInt(BUY * 1e6)) * 99n) / 100n;
sigs.buy = await sendAndConfirmTransaction(conn, buildBuy(minOut), [buyer], { commitment: "confirmed" });
const gotYes = (await getAccount(conn, atas.yes)).amount;
log(`BUY ${sigs.buy} → received ${fmt6(gotYes)} YES (quote ${fmt6(quotedYes)})`);

// 3. wait for expiry, keeper triggers resolution
for (;;) {
  await tick();
  const m = (await fetchCoverMarkets(conn)).find((x) => x.address.equals(coverMarketPda(p.market)));
  if (m.statusName !== "OPEN") {
    log(`market ${m.statusName}: ${m.yesWon ? "YES" : "NO"} won; Pyth price ${m.resolvedPrice} (expo ${m.expo}) publish_time ${m.resolvedPublishTime} vs strike ${m.strike}`);
    sigs.yesWon = m.yesWon; break;
  }
  log(`waiting… expiry ${mk.endTs}, now ${Math.floor(Date.now() / 1000)}`);
  await sleep(15_000);
}
const resolveSig = (await conn.getSignaturesForAddress(coverMarketPda(p.market), { limit: 1 }))[0]?.signature;
sigs.resolve = resolveSig;

// 4. claims: buyer (wins if YES) and Canopy LP seed (holds the other side)
const claim = async (kp, label) => {
  const a = userAtas(kp.publicKey, mint, p);
  const before = (await getAccount(conn, a.collateral)).amount;
  const s = await send(conn, [kp], [ixClaimWinnings(kp.publicKey, mint, p, a)], label, { quiet: true });
  const after = (await getAccount(conn, a.collateral)).amount;
  log(`${label}: ${s} → +${fmt6(after - before)} test-USDC`);
  return s;
};
sigs.buyerClaim = await claim(buyer, "buyer claim_winnings");
sigs.lpClaim = await claim(admin, "Canopy seed-LP claim_winnings (tokens in admin wallet only; LP pool withdrawal not included)").catch((e) => { log("LP claim skipped:", String(e.message).slice(0, 120)); return null; });
console.log("DEMO " + JSON.stringify({ market: mk.market, strike: mk.strike, expo: mk.expo, endTs: mk.endTs, quotedYes: quotedYes.toString(), receivedYes: gotYes.toString(), sigs }, null, 2));
