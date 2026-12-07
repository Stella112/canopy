// Create a Cover market (canopy_cover → pm-AMM, PDA authority) and seed liquidity from the admin.
// Usage: ADMIN_KEYPAIR=... node scripts/admin/create-market.mjs --feed SOL --cmp BELOW --strike-bps -200 --duration 3600 --seed 500 [--open-bps 5000] [--window 300] [--max-conf-bps 50]
//   --strike-bps: strike relative to the current Pyth price, in basis points (-200 = 2% below spot). --strike sets an absolute raw strike instead.
// Seed liquidity is Canopy's own test-USDC and is labelled as such in the UI (CLAUDE.md §5: LP loses ~half on average at 0% fees).
import { PublicKey } from "@solana/web3.js";
import { getOrCreateAssociatedTokenAccount, createAssociatedTokenAccountIdempotentInstruction, mintTo } from "@solana/spl-token";
import {
  CFG, connection, loadKeypair, log, feed, decodePriceUpdateV2, ixCreateCoverMarket, ixDepositLiquidity, userAtas, send, COMPARATOR, coverMarketPda,
} from "../lib/canopy.mjs";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith("--") ? [...acc, [a.slice(2), arr[i + 1]]] : acc), []));
export async function createMarket(opts) {
  const conn = connection();
  const admin = loadKeypair(process.env.ADMIN_KEYPAIR);
  const f = feed(opts.feed);
  const spot = decodePriceUpdateV2((await conn.getAccountInfo(new PublicKey(f.pushAccount))).data, f.feedId);
  const strike = opts.strike != null ? BigInt(opts.strike) : (spot.price * BigInt(10_000 + Number(opts.strikeBps ?? 0))) / 10_000n;
  const endTs = Math.floor(Date.now() / 1000) + Number(opts.duration);
  const cmp = COMPARATOR[opts.cmp];
  if (cmp == null) throw new Error("--cmp must be BELOW or ABOVE");
  const marketId = BigInt(Date.now());
  const px = (v) => (Number(v) * 10 ** spot.expo).toFixed(Math.max(0, -spot.expo));
  const label = `${f.key} ${opts.cmp} ${px(strike)}`.slice(0, 32);
  const name = `Canopy Cover: ${f.label} ${opts.cmp.toLowerCase()} ${px(strike)}`.slice(0, 64);
  log(`spot ${px(spot.price)} (expo ${spot.expo}, publish ${spot.publishTime}) → strike ${px(strike)} raw ${strike}, ${opts.cmp}, expiry ${new Date(endTs * 1000).toISOString()}`);
  const mint = new PublicKey(CFG.collateralMint);
  const { ix, pdas } = ixCreateCoverMarket(admin.publicKey, mint, {
    marketId, endTs, name, initialPriceBps: Number(opts.openBps ?? 5000), feedId: f.feedId, comparator: cmp, strike, expo: spot.expo,
    windowSecs: Number(opts.window ?? 300), maxConfBps: Number(opts.maxConfBps ?? 50), label,
  });
  const createSig = await send(conn, [admin], [ix], "create_cover_market");

  const seed = Number(opts.seed ?? 0);
  let seedSig = null;
  if (seed > 0) {
    const atas = userAtas(admin.publicKey, mint, pdas);
    const adminUsdc = await getOrCreateAssociatedTokenAccount(conn, admin, mint, admin.publicKey);
    await mintTo(conn, admin, mint, adminUsdc.address, admin, BigInt(seed * 1e6));
    seedSig = await send(conn, [admin], [
      createAssociatedTokenAccountIdempotentInstruction(admin.publicKey, atas.yes, admin.publicKey, pdas.yesMint),
      createAssociatedTokenAccountIdempotentInstruction(admin.publicKey, atas.no, admin.publicKey, pdas.noMint),
      ixDepositLiquidity(admin.publicKey, mint, pdas, atas, seed * 1e6, seed * 1e6),
    ], `deposit_liquidity ${seed} test-USDC (Canopy seed liquidity)`);
  }
  const out = { market: pdas.market.toBase58(), coverMarket: coverMarketPda(pdas.market).toBase58(), feed: f.key, cmp: opts.cmp, strike: strike.toString(), expo: spot.expo, endTs, createSig, seedSig };
  console.log("MARKET " + JSON.stringify(out));
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await createMarket({ feed: args.feed, cmp: args.cmp, strike: args.strike, strikeBps: args["strike-bps"], duration: args.duration ?? 3600,
    seed: args.seed ?? 500, openBps: args["open-bps"], window: args.window, maxConfBps: args["max-conf-bps"] });
}
