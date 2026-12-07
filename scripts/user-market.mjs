// Prove a NON-admin wallet can create a Cover market (create_user_market) and seed it with its own test-USDC.
// Usage: CREATOR_KEYPAIR=... node scripts/user-market.mjs --feed SOL --cmp BELOW --strike-bps -100 --duration 600 --seed 50
// The creator must already hold test-USDC (scripts/admin/mint-usdc.mjs). Prints signatures and the cover_authority lamport delta.
import { PublicKey } from "@solana/web3.js";
import { createAssociatedTokenAccountIdempotentInstruction } from "@solana/spl-token";
import {
  CFG, connection, loadKeypair, log, feed, decodePriceUpdateV2, ixCreateUserMarket, ixDepositLiquidity, userAtas, send, COMPARATOR,
  coverMarketPda, coverAuthority, coverConfig, decodeCoverMarket,
} from "./lib/canopy.mjs";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith("--") ? [...acc, [a.slice(2), arr[i + 1]]] : acc), []));
const conn = connection();
const creator = loadKeypair(process.env.CREATOR_KEYPAIR);
// Config layout: 8-byte discriminator then the admin pubkey (programs/canopy_cover/src/lib.rs, struct Config).
const admin = new PublicKey((await conn.getAccountInfo(coverConfig())).data.subarray(8, 40)).toBase58();
if (creator.publicKey.toBase58() === admin) throw new Error("use a non-admin wallet for this proof");
const f = feed(args.feed ?? "SOL");
const spot = decodePriceUpdateV2((await conn.getAccountInfo(new PublicKey(f.pushAccount))).data, f.feedId);
const cmpName = args.cmp ?? "BELOW";
const strike = (spot.price * BigInt(10_000 + Number(args["strike-bps"] ?? 0))) / 10_000n;
const endTs = Math.floor(Date.now() / 1000) + Number(args.duration ?? 600);
const px = (v) => (Number(v) * 10 ** spot.expo).toFixed(Math.max(0, -spot.expo));
const label = `${f.key} ${cmpName} ${px(strike)}`.slice(0, 32);
const name = `Canopy Cover: ${f.label} ${cmpName.toLowerCase()} ${px(strike)}`.slice(0, 64);
const mint = new PublicKey(CFG.collateralMint);
log(`creator ${creator.publicKey.toBase58()} (config admin is ${admin})`);
log(`spot ${px(spot.price)} → strike ${px(strike)} ${cmpName}, expiry ${new Date(endTs * 1000).toISOString()}`);

const authBefore = await conn.getBalance(coverAuthority());
const { ix, pdas } = ixCreateUserMarket(creator.publicKey, mint, {
  marketId: BigInt(Date.now()), endTs, name, initialPriceBps: Number(args["open-bps"] ?? 5000), feedId: f.feedId,
  comparator: COMPARATOR[cmpName], strike, expo: spot.expo, label, pushAccount: f.pushAccount,
});
const createSig = await send(conn, [creator], [ix], "create_user_market");
const authAfter = await conn.getBalance(coverAuthority());
log(`cover_authority lamports before ${authBefore} after ${authAfter} (delta ${authAfter - authBefore}; 0 = creator refunded the PDA)`);

const seed = Number(args.seed ?? 50);
const atas = userAtas(creator.publicKey, mint, pdas);
const seedSig = await send(conn, [creator], [
  createAssociatedTokenAccountIdempotentInstruction(creator.publicKey, atas.yes, creator.publicKey, pdas.yesMint),
  createAssociatedTokenAccountIdempotentInstruction(creator.publicKey, atas.no, creator.publicKey, pdas.noMint),
  ixDepositLiquidity(creator.publicKey, mint, pdas, atas, seed * 1e6, seed * 1e6),
], `deposit_liquidity ${seed} test-USDC from the creator`);
const cm = decodeCoverMarket((await conn.getAccountInfo(coverMarketPda(pdas.market))).data);
console.log("USER_MARKET " + JSON.stringify({ market: pdas.market.toBase58(), coverMarket: coverMarketPda(pdas.market).toBase58(), label: cm.label,
  window: cm.windowSecs, maxConfBps: cm.maxConfBps, status: cm.statusName, createSig, seedSig, pdaDelta: authAfter - authBefore }));
