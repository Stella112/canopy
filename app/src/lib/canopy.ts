// Browser client for Canopy Cover (devnet). Ported from scripts/lib/canopy.mjs (verified on devnet in S1/S4/T1).
// Discriminators precomputed as sha256("global:<ix>")[0..8] / sha256("account:<Name>")[0..8] and cross-checked
// against idls/pm_amm.json for the pm-AMM ones. Account orders copied from idls/pm_amm.json (Sprint 20).
import { Buffer } from "buffer";
import {
  ComputeBudgetProgram, Connection, PublicKey, SYSVAR_RENT_PUBKEY, SystemProgram, Transaction, TransactionInstruction, type AccountMeta,
} from "@solana/web3.js";
import {
  AccountLayout, TOKEN_PROGRAM_ID, createAssociatedTokenAccountIdempotentInstruction, getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import devnet from "@/config/devnet.json";
import feedsCfg from "@/config/feeds.json";

export type Feed = (typeof feedsCfg.feeds)[number];
export const FEEDS: Feed[] = feedsCfg.feeds;
export const CFG = devnet as typeof devnet & { collateralMint: string | null };
export const PM = new PublicKey(CFG.pmAmmProgram);
export const COVER = new PublicKey(CFG.coverProgram);
export const RPC_URL = process.env.NEXT_PUBLIC_RPC_URL || "https://api.devnet.solana.com";

const D = {
  mintPair: [19, 149, 94, 110, 181, 186, 33, 107],
  swapYesNo: [169, 106, 120, 195, 169, 11, 252, 52],
  claimWinnings: [161, 215, 24, 59, 14, 236, 242, 221],
  redeemPair: [157, 102, 125, 192, 31, 48, 165, 114], // idls/pm_amm.json redeem_pair
  accCoverMarket: [218, 0, 52, 133, 138, 239, 201, 161],
  accMarket: [219, 190, 213, 55, 0, 227, 198, 154],
  // sha256("global:<name>")[0..8]; deposit_liquidity matches idls/pm_amm.json.
  createUserMarket: [16, 0, 177, 66, 40, 233, 1, 252],
  depositLiquidity: [245, 99, 59, 25, 151, 71, 233, 249],
};
const u8 = (n: number) => Buffer.from([n]);
const u64 = (n: bigint | number) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; };
const m = (pubkey: PublicKey, isWritable = false, isSigner = false): AccountMeta => ({ pubkey, isSigner, isWritable });
const pda = (seeds: Buffer[], prog: PublicKey) => PublicKey.findProgramAddressSync(seeds, prog)[0];

export const STATUS = ["OPEN", "RESOLVED", "UNRESOLVED", "ADMIN_RESOLVED"] as const;
export type Status = (typeof STATUS)[number];

export interface CoverMarket {
  address: PublicKey;
  pmMarket: PublicKey;
  feedId: string;
  comparator: 0 | 1; // 0 BELOW, 1 ABOVE
  strike: bigint;
  expo: number;
  expiry: number;
  windowSecs: number;
  maxConfBps: number;
  status: Status;
  yesWon: boolean;
  resolvedPrice: bigint;
  resolvedConf: bigint;
  resolvedPublishTime: number;
  label: string;
  feed?: Feed;
}

export function decodeCoverMarket(address: PublicKey, d: Buffer): CoverMarket | null {
  if (!D.accCoverMarket.every((v, i) => d[i] === v)) return null;
  let o = 8;
  const pmMarket = new PublicKey(d.subarray(o, o + 32)); o += 32;
  const feedId = "0x" + d.subarray(o, o + 32).toString("hex"); o += 32;
  const comparator = d[o] as 0 | 1; o += 1;
  const strike = d.readBigInt64LE(o); o += 8;
  const expo = d.readInt32LE(o); o += 4;
  const expiry = Number(d.readBigInt64LE(o)); o += 8;
  const windowSecs = Number(d.readBigInt64LE(o)); o += 8;
  const maxConfBps = Number(d.readBigUInt64LE(o)); o += 8;
  const status = STATUS[d[o]] ?? "OPEN"; o += 1;
  const yesWon = d[o] === 1; o += 1;
  const resolvedPrice = d.readBigInt64LE(o); o += 8;
  const resolvedConf = d.readBigUInt64LE(o); o += 8;
  const resolvedPublishTime = Number(d.readBigInt64LE(o)); o += 8;
  const len = d.readUInt32LE(o); o += 4;
  const label = d.subarray(o, o + len).toString("utf8");
  const feed = FEEDS.find((f) => f.feedId.toLowerCase() === feedId.toLowerCase());
  return { address, pmMarket, feedId, comparator, strike, expo, expiry, windowSecs, maxConfBps, status, yesWon,
    resolvedPrice, resolvedConf, resolvedPublishTime, label, feed };
}

export async function fetchCoverMarkets(conn: Connection): Promise<CoverMarket[]> {
  const accs = await conn.getProgramAccounts(COVER, {
    filters: [{ memcmp: { offset: 0, bytes: bs58encode(Buffer.from(D.accCoverMarket)) } }],
  });
  return accs
    .map((a) => decodeCoverMarket(a.pubkey, Buffer.from(a.account.data)))
    .filter((x): x is CoverMarket => !!x)
    .sort((a, b) => b.expiry - a.expiry);
}

export async function fetchCoverMarket(conn: Connection, address: PublicKey): Promise<CoverMarket | null> {
  const a = await conn.getAccountInfo(address);
  return a ? decodeCoverMarket(address, Buffer.from(a.data)) : null;
}

/** pm-AMM Market fields we display (layout from idls/pm_amm.json `Market`). */
export function decodePmMarket(d: Buffer) {
  if (!D.accMarket.every((v, i) => d[i] === v)) return null;
  return {
    startTs: Number(d.readBigInt64LE(240)),
    endTs: Number(d.readBigInt64LE(248)),
    resolved: d[376] === 1,
    winningSide: d[377], // 1 = YES, 2 = NO (observed in S4 logs)
  };
}

export function pdasFromMarket(market: PublicKey) {
  return {
    market,
    yesMint: pda([Buffer.from("yes_mint"), market.toBuffer()], PM),
    noMint: pda([Buffer.from("no_mint"), market.toBuffer()], PM),
    vault: pda([Buffer.from("vault"), market.toBuffer()], PM),
    poolYes: pda([Buffer.from("pool_yes"), market.toBuffer()], PM),
    poolNo: pda([Buffer.from("pool_no"), market.toBuffer()], PM),
  };
}
export type MarketPdas = ReturnType<typeof pdasFromMarket>;

export function collateralMint(): PublicKey {
  if (!CFG.collateralMint) throw new Error("Collateral mint not configured (run scripts/admin/init.mjs)");
  return new PublicKey(CFG.collateralMint);
}

export function userAtas(owner: PublicKey, p: MarketPdas) {
  const mint = collateralMint();
  return {
    collateral: getAssociatedTokenAddressSync(mint, owner, true),
    yes: getAssociatedTokenAddressSync(p.yesMint, owner, true),
    no: getAssociatedTokenAddressSync(p.noMint, owner, true),
  };
}

const pmIx = (disc: number[], keys: AccountMeta[], data: Buffer = Buffer.alloc(0)) =>
  new TransactionInstruction({ programId: PM, keys, data: Buffer.concat([Buffer.from(disc), data]) });

/** BUY YES = mint_pair(amount) + swap_yes_no(NoToYes=1, amount, minOut) in one tx (proven in S1). */
export type Side = "YES" | "NO";

/** Buy one side: mint_pair(amount) gives amount YES + amount NO, then swap_yes_no sells the unwanted side into the wanted one.
 *  YesNoDirection (idls/pm_amm.json): 0 = YesToNo, 1 = NoToYes. */
export function buildBuyTx(owner: PublicKey, p: MarketPdas, side: Side, amountRaw: bigint, minOut: bigint): Transaction {
  const a = userAtas(owner, p);
  const mint = collateralMint();
  return new Transaction().add(
    ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }),
    createAssociatedTokenAccountIdempotentInstruction(owner, a.yes, owner, p.yesMint),
    createAssociatedTokenAccountIdempotentInstruction(owner, a.no, owner, p.noMint),
    pmIx(D.mintPair, [m(owner, true, true), m(p.market), m(mint), m(p.yesMint, true), m(p.noMint, true), m(p.vault, true),
      m(a.collateral, true), m(a.yes, true), m(a.no, true), m(TOKEN_PROGRAM_ID)], u64(amountRaw)),
    pmIx(D.swapYesNo, [m(owner, true, true), m(p.market, true), m(p.yesMint), m(p.noMint), m(p.poolYes, true), m(p.poolNo, true),
      m(a.yes, true), m(a.no, true), m(TOKEN_PROGRAM_ID)], Buffer.concat([u8(side === "YES" ? 1 : 0), u64(amountRaw), u64(minOut)])),
  );
}

/**
 * Sell (early exit) without any pm-AMM change: swap_yes_no turns part of the held side into the other side, then
 * redeem_pair burns equal YES+NO for collateral 1:1 (idls/pm_amm.json; the upstream README documents this sell path).
 * swapIn = tokens of `side` swapped, minSwapOut = slippage floor on the other side, pairs = pairs redeemed (= proceeds).
 */
export function buildSellTx(owner: PublicKey, p: MarketPdas, side: Side, swapIn: bigint, minSwapOut: bigint, pairs: bigint): Transaction {
  const a = userAtas(owner, p);
  const mint = collateralMint();
  return new Transaction().add(
    ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }),
    createAssociatedTokenAccountIdempotentInstruction(owner, a.collateral, owner, mint),
    pmIx(D.swapYesNo, [m(owner, true, true), m(p.market, true), m(p.yesMint), m(p.noMint), m(p.poolYes, true), m(p.poolNo, true),
      m(a.yes, true), m(a.no, true), m(TOKEN_PROGRAM_ID)], Buffer.concat([u8(side === "YES" ? 0 : 1), u64(swapIn), u64(minSwapOut)])),
    pmIx(D.redeemPair, [m(owner, true, true), m(p.market), m(mint), m(p.yesMint, true), m(p.noMint, true), m(p.vault, true),
      m(a.yes, true), m(a.no, true), m(a.collateral, true), m(TOKEN_PROGRAM_ID)], u64(pairs)),
  );
}

export interface SellQuote { side: Side; tokensRaw: bigint; swapIn: bigint; swapOut: bigint; pairs: bigint; proceedsRaw: bigint; minSwapOut: bigint; pricePerToken: number }

/** Other-side tokens received for swapping `amountIn` of `side`: a simulation of the swap alone (the AMM's own answer). */
async function simulateSwapOut(conn: Connection, owner: PublicKey, p: MarketPdas, side: Side, amountIn: bigint, blockhash: string, before: bigint): Promise<bigint> {
  const a = userAtas(owner, p);
  const other = side === "YES" ? a.no : a.yes;
  const tx = new Transaction().add(ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }), pmIx(D.swapYesNo, [m(owner, true, true), m(p.market, true), m(p.yesMint), m(p.noMint), m(p.poolYes, true), m(p.poolNo, true),
    m(a.yes, true), m(a.no, true), m(TOKEN_PROGRAM_ID)], Buffer.concat([u8(side === "YES" ? 0 : 1), u64(amountIn), u64(0)])));
  tx.feePayer = owner; tx.recentBlockhash = blockhash;
  const sim = await conn.simulateTransaction(tx, undefined, [other]);
  if (sim.value.err) throw new Error(`Sell quote failed: ${(sim.value.logs ?? []).find((l) => l.includes("Error")) ?? JSON.stringify(sim.value.err)}`);
  const acc = sim.value.accounts?.[0];
  if (!acc) throw new Error("Sell quote failed: no simulated account data");
  return AccountLayout.decode(Buffer.from(acc.data[0], "base64")).amount - before;
}

/**
 * Sell quote for `tokensRaw` of `side`: find the swap size s where (tokens − s) ≈ swap output, by bisection over real
 * simulations, then redeem that many pairs. Proceeds are what redeem_pair pays (1 collateral per pair).
 */
export async function quoteSell(conn: Connection, owner: PublicKey, p: MarketPdas, side: Side, tokensRaw: bigint): Promise<SellQuote> {
  const { blockhash } = await conn.getLatestBlockhash("confirmed");
  const a = userAtas(owner, p);
  const before = await tokenBalance(conn, side === "YES" ? a.no : a.yes);
  let lo = 0n, hi = tokensRaw, bestS = 0n, bestOut = 0n;
  for (let i = 0; i < 12 && hi - lo > 1n; i++) {
    const s = (lo + hi) / 2n;
    const out = await simulateSwapOut(conn, owner, p, side, s, blockhash, before);
    if (tokensRaw - s > out) { lo = s; } else { hi = s; }
    bestS = s; bestOut = out;
  }
  const pairs0 = bestOut < tokensRaw - bestS ? bestOut : tokensRaw - bestS;
  const minSwapOut = (bestOut * 99n) / 100n; // 1% slippage tolerance on the swap leg
  const pairs = pairs0 < minSwapOut ? pairs0 : minSwapOut; // redeem no more than the slippage floor guarantees
  return { side, tokensRaw, swapIn: bestS, swapOut: bestOut, pairs, proceedsRaw: pairs, minSwapOut, pricePerToken: Number(pairs) / Number(tokensRaw) };
}

export function buildBuyYesTx(owner: PublicKey, p: MarketPdas, amountRaw: bigint, minOut: bigint): Transaction {
  return buildBuyTx(owner, p, "YES", amountRaw, minOut);
}

export function buildClaimTx(owner: PublicKey, p: MarketPdas): Transaction {
  const a = userAtas(owner, p);
  const mint = collateralMint();
  return new Transaction().add(
    ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }),
    pmIx(D.claimWinnings, [m(owner, true, true), m(p.market), m(mint), m(p.yesMint, true), m(p.noMint, true), m(p.vault, true),
      m(a.yes, true), m(a.no, true), m(a.collateral, true), m(TOKEN_PROGRAM_ID)], u64(0)),
  );
}

export interface Quote {
  side: Side;
  payRaw: bigint;
  outRaw: bigint; // total tokens of `side` the buyer ends with from this tx
  yesOutRaw: bigint; // = outRaw (kept for YES-only callers)
  pricePerDollar: number; // premium per $1 of payout
  minOut: bigint; // swap-leg min output with 1% tolerance
  unitsConsumed?: number;
}

/** Premium = the AMM's own answer: simulate the exact buy tx and read the buyer's token balance after it (S1 method). */
export async function quoteBuy(conn: Connection, owner: PublicKey, p: MarketPdas, side: Side, amountRaw: bigint): Promise<Quote> {
  const a = userAtas(owner, p);
  const ata = side === "YES" ? a.yes : a.no;
  const tx = buildBuyTx(owner, p, side, amountRaw, 0n);
  tx.feePayer = owner;
  tx.recentBlockhash = (await conn.getLatestBlockhash("confirmed")).blockhash;
  const before = await tokenBalance(conn, ata);
  const sim = await conn.simulateTransaction(tx, undefined, [ata]);
  if (sim.value.err) {
    const why = (sim.value.logs ?? []).find((l) => l.includes("Error")) ?? JSON.stringify(sim.value.err);
    throw new Error(`Quote failed: ${why}`);
  }
  const acc = sim.value.accounts?.[0];
  if (!acc) throw new Error("Quote failed: no simulated account data");
  const after = AccountLayout.decode(Buffer.from(acc.data[0], "base64")).amount;
  const outRaw = after - before;
  const swapLeg = outRaw - amountRaw;
  return {
    side,
    payRaw: amountRaw,
    outRaw,
    yesOutRaw: outRaw,
    pricePerDollar: Number(amountRaw) / Number(outRaw),
    minOut: swapLeg > 0n ? (swapLeg * 99n) / 100n : 0n,
    unitsConsumed: sim.value.unitsConsumed,
  };
}

export function quoteBuyYes(conn: Connection, owner: PublicKey, p: MarketPdas, amountRaw: bigint): Promise<Quote> {
  return quoteBuy(conn, owner, p, "YES", amountRaw);
}

export async function tokenBalance(conn: Connection, ata: PublicKey): Promise<bigint> {
  const info = await conn.getAccountInfo(ata);
  if (!info) return 0n;
  return AccountLayout.decode(info.data).amount;
}

// ---- Pyth push account (PriceUpdateV2, receiver IDL v0.2.1; S2 §1) ----
export interface PythPrice { price: bigint; conf: bigint; expo: number; publishTime: number; full: boolean }
export function decodePriceUpdateV2(d: Buffer, expectFeedHex?: string): PythPrice {
  let o = 8 + 32;
  const tag = d[o]; o += tag === 0 ? 2 : 1;
  const feedId = d.subarray(o, o + 32).toString("hex"); o += 32;
  if (expectFeedHex && feedId !== expectFeedHex.replace(/^0x/, "").toLowerCase()) throw new Error("Pyth account feed mismatch");
  const price = d.readBigInt64LE(o); o += 8;
  const conf = d.readBigUInt64LE(o); o += 8;
  const expo = d.readInt32LE(o); o += 4;
  const publishTime = Number(d.readBigInt64LE(o));
  return { price, conf, expo, publishTime, full: tag === 1 };
}
export async function fetchPythPrice(conn: Connection, f: Feed): Promise<PythPrice | null> {
  if (!f.pushAccount) return null;
  const a = await conn.getAccountInfo(new PublicKey(f.pushAccount));
  return a ? decodePriceUpdateV2(Buffer.from(a.data), f.feedId) : null;
}

// ---- formatting ----
export const toNum = (raw: bigint, expo: number) => Number(raw) * 10 ** expo;
export function fmtPrice(raw: bigint, expo: number) {
  const v = toNum(raw, expo);
  const dp = v >= 1000 ? 2 : v >= 10 ? 3 : 5;
  return v.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp });
}
export const fmtUsdc = (raw: bigint) => (Number(raw) / 1e6).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const comparatorWord = (c: 0 | 1) => (c === 0 ? "below" : "above");
export const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
export const explorerAddr = (a: string) => `https://explorer.solana.com/address/${a}?cluster=devnet`;

/** The market's resolution rule in plain language (SPEC D8). Shown wherever the market is sold. */
export function ruleText(cm: CoverMarket): string {
  const name = cm.feed?.label ?? cm.feedId;
  return (
    `Pays 1 test-USDC per YES token if the Pyth ${name} price is ${comparatorWord(cm.comparator)} ${fmtPrice(cm.strike, cm.expo)} ` +
    `at expiry (${new Date(cm.expiry * 1000).toUTCString()}), otherwise 0. Settled on-chain by the Canopy program from the Pyth ` +
    `price update read in the resolve transaction, which must be published between expiry and expiry + ${cm.windowSecs}s, be fully ` +
    `verified, and have a confidence interval of at most ${(cm.maxConfBps / 100).toFixed(2)}% of the price. If no such update is ` +
    `available in that window the market is flagged UNRESOLVED and escalated to a human — no price is picked silently. ` +
    `A price exactly equal to the strike pays NO.`
  );
}

// Minimal base58 encoder (for the memcmp filter) to avoid an extra dependency.
const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export function bs58encode(buf: Buffer): string {
  let n = BigInt("0x" + (buf.toString("hex") || "0"));
  let out = "";
  while (n > 0n) { out = B58[Number(n % 58n)] + out; n /= 58n; }
  for (const b of buf) { if (b === 0) out = "1" + out; else break; }
  return out;
}

// ---- User-created markets (canopy_cover.create_user_market) + seeding (pm-AMM deposit_liquidity) ----
const METAPLEX = new PublicKey(CFG.metaplexTokenMetadata);
const i32 = (n: number) => { const b = Buffer.alloc(4); b.writeInt32LE(n); return b; };
const i64 = (n: bigint | number) => { const b = Buffer.alloc(8); b.writeBigInt64LE(BigInt(n)); return b; };
const u16 = (n: number) => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b; };
const str = (s: string) => { const d = Buffer.from(s, "utf8"); const l = Buffer.alloc(4); l.writeUInt32LE(d.length); return Buffer.concat([l, d]); };

export interface NewMarket { feed: Feed; comparator: 0 | 1; strike: bigint; expo: number; endTs: number; initialPriceBps: number }

/** Market creation tx, signed by any wallet (creator pays all rent). Window 300s / max conf 50 bps are fixed on-chain. */
export function buildCreateUserMarketTx(creator: PublicKey, n: NewMarket): { tx: Transaction; market: PublicKey; coverMarket: PublicKey } {
  const id = new Uint8Array(8); crypto.getRandomValues(id);
  const idLe = Buffer.from(id);
  const market = pda([Buffer.from("market"), idLe], PM);
  const p = pdasFromMarket(market);
  const md = (mint: PublicKey) => pda([Buffer.from("metadata"), METAPLEX.toBuffer(), mint.toBuffer()], METAPLEX);
  const coverMarket = pda([Buffer.from("cover"), market.toBuffer()], COVER);
  const coverAuthority = pda([Buffer.from("cover_authority")], COVER);
  const strikeText = fmtPrice(n.strike, n.expo).replace(/,/g, "");
  const word = n.comparator === 0 ? "BELOW" : "ABOVE";
  const label = `${n.feed.key} ${word} ${strikeText}`.slice(0, 32);
  const name = `Canopy Cover: ${n.feed.label} ${word.toLowerCase()} ${strikeText}`.slice(0, 64);
  const data = Buffer.concat([
    Buffer.from(D.createUserMarket), idLe, i64(n.endTs), str(name), u16(n.initialPriceBps),
    Buffer.from(n.feed.feedId.replace(/^0x/, ""), "hex"), u8(n.comparator), i64(n.strike), i32(n.expo), str(label),
  ]);
  const keys = [
    m(creator, true, true), m(coverMarket, true), m(coverAuthority, true), m(market, true), m(collateralMint()),
    m(p.yesMint, true), m(p.noMint, true), m(p.vault, true), m(p.poolYes, true), m(p.poolNo, true),
    m(md(p.yesMint), true), m(md(p.noMint), true), m(METAPLEX), m(SystemProgram.programId), m(TOKEN_PROGRAM_ID),
    m(SYSVAR_RENT_PUBKEY), m(PM), m(new PublicKey(n.feed.pushAccount!)),
  ];
  const tx = new Transaction().add(
    ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }),
    new TransactionInstruction({ programId: COVER, keys, data }),
  );
  return { tx, market, coverMarket };
}

/** Seed liquidity into a pm-AMM market from the caller's own test-USDC (LP; at 0% fees an LP is expected to lose on average). */
export function buildDepositTx(owner: PublicKey, market: PublicKey, amountRaw: bigint): Transaction {
  const p = pdasFromMarket(market);
  const a = userAtas(owner, p);
  const lp = pda([Buffer.from("lp"), market.toBuffer(), owner.toBuffer()], PM);
  return new Transaction().add(
    ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }),
    createAssociatedTokenAccountIdempotentInstruction(owner, a.yes, owner, p.yesMint),
    createAssociatedTokenAccountIdempotentInstruction(owner, a.no, owner, p.noMint),
    pmIx(D.depositLiquidity, [m(owner, true, true), m(market, true), m(collateralMint()), m(p.yesMint, true), m(p.noMint, true),
      m(p.vault, true), m(p.poolYes, true), m(p.poolNo, true), m(a.collateral, true), m(a.yes, true), m(a.no, true),
      m(lp, true), m(SystemProgram.programId), m(TOKEN_PROGRAM_ID)], Buffer.concat([u64(amountRaw), u64(amountRaw)])),
  );
}

/** True if Canopy's admin wallet has a pm-AMM LP account in this market (i.e. Canopy provided seed liquidity). */
export async function canopySeeded(conn: Connection, market: PublicKey): Promise<boolean> {
  const lp = pda([Buffer.from("lp"), market.toBuffer(), new PublicKey(CFG.admin).toBuffer()], PM);
  return (await conn.getAccountInfo(lp)) !== null;
}
