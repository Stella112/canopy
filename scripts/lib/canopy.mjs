// Shared helpers for Canopy admin scripts, keeper and demo runner (Node, devnet).
// Addresses come from app/src/config/{devnet,feeds}.json (each traced in docs/FACTS.md).
// pm-AMM PDA seeds and account lists are the ones proven in S1/S4 (scripts/spikes/s4_spike.mjs).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import {
  Connection, Keypair, PublicKey, SystemProgram, Transaction, TransactionInstruction,
  ComputeBudgetProgram, SYSVAR_RENT_PUBKEY, sendAndConfirmTransaction,
} from "@solana/web3.js";
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync } from "@solana/spl-token";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const CONFIG_PATH = path.join(ROOT, "app/src/config/devnet.json");
export const CFG = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
export const FEEDS = JSON.parse(fs.readFileSync(path.join(ROOT, "app/src/config/feeds.json"), "utf8")).feeds;
export const PM_IDL = JSON.parse(fs.readFileSync(path.join(ROOT, "idls/pm_amm.json"), "utf8"));

export const PM = new PublicKey(CFG.pmAmmProgram);
export const COVER = new PublicKey(CFG.coverProgram);
export const METAPLEX = new PublicKey(CFG.metaplexTokenMetadata);
export { TOKEN_PROGRAM_ID, SystemProgram, SYSVAR_RENT_PUBKEY, PublicKey };

export const log = (...a) => console.log(new Date().toISOString(), ...a);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const fmt6 = (raw) => (Number(raw) / 1e6).toFixed(6);
export const pda = (seeds, prog) => PublicKey.findProgramAddressSync(seeds, prog)[0];
export const disc = (name) => crypto.createHash("sha256").update(`global:${name}`).digest().subarray(0, 8);
export const accDisc = (name) => crypto.createHash("sha256").update(`account:${name}`).digest().subarray(0, 8);
export const u8 = (n) => Buffer.from([n]);
export const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b; };
export const i32 = (n) => { const b = Buffer.alloc(4); b.writeInt32LE(n); return b; };
export const u64 = (n) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; };
export const i64 = (n) => { const b = Buffer.alloc(8); b.writeBigInt64LE(BigInt(n)); return b; };
export const str = (s) => { const d = Buffer.from(s, "utf8"); const l = Buffer.alloc(4); l.writeUInt32LE(d.length); return Buffer.concat([l, d]); };
export const bool = (v) => Buffer.from([v ? 1 : 0]);
export const CU = () => ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 });
export const meta = (pubkey, isWritable = false, isSigner = false) => ({ pubkey, isSigner, isWritable });

// Self-check the Anchor discriminator scheme against the verified pm-AMM IDL.
for (const ix of PM_IDL.instructions) {
  if (Buffer.compare(disc(ix.name), Buffer.from(ix.discriminator)) !== 0) throw new Error("discriminator scheme mismatch: " + ix.name);
}

export function loadKeypair(p) {
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(p, "utf8"))));
}
export function connection() {
  const url = process.env.RPC_URL || "https://api.devnet.solana.com";
  return new Connection(url, "confirmed");
}
export function feed(key) {
  const f = FEEDS.find((x) => x.key === key);
  if (!f) throw new Error(`unknown feed ${key}`);
  if (f.status !== "LIVE" || !f.pushAccount) throw new Error(`feed ${key} is ${f.status}, not usable on devnet`);
  return f;
}
export const feedIdBytes = (hex) => Buffer.from(hex.replace(/^0x/, ""), "hex");

// PriceUpdateV2 decode (receiver IDL v0.2.1; S2 §1). Self-checks feed id when given.
export function decodePriceUpdateV2(d, expectFeedHex) {
  let o = 8 + 32; const tag = d[o]; o += tag === 0 ? 2 : 1;
  const feedId = d.subarray(o, o + 32); o += 32;
  if (expectFeedHex && Buffer.compare(feedId, feedIdBytes(expectFeedHex)) !== 0) throw new Error("push account feed id mismatch");
  const price = d.readBigInt64LE(o); o += 8; const conf = d.readBigUInt64LE(o); o += 8;
  const expo = d.readInt32LE(o); o += 4; const publishTime = Number(d.readBigInt64LE(o));
  return { full: tag === 1, price, conf, expo, publishTime };
}

// ---- pm-AMM market PDAs (S1/S4) ----
export function marketPdas(marketId) {
  const idLe = u64(marketId);
  const market = pda([Buffer.from("market"), idLe], PM);
  const yesMint = pda([Buffer.from("yes_mint"), market.toBuffer()], PM);
  const noMint = pda([Buffer.from("no_mint"), market.toBuffer()], PM);
  const md = (mint) => pda([Buffer.from("metadata"), METAPLEX.toBuffer(), mint.toBuffer()], METAPLEX);
  return {
    idLe, market, yesMint, noMint,
    vault: pda([Buffer.from("vault"), market.toBuffer()], PM),
    poolYes: pda([Buffer.from("pool_yes"), market.toBuffer()], PM),
    poolNo: pda([Buffer.from("pool_no"), market.toBuffer()], PM),
    yesMeta: md(yesMint), noMeta: md(noMint),
  };
}
export function pdasFromMarket(market) {
  const md = (mint) => pda([Buffer.from("metadata"), METAPLEX.toBuffer(), mint.toBuffer()], METAPLEX);
  const yesMint = pda([Buffer.from("yes_mint"), market.toBuffer()], PM);
  const noMint = pda([Buffer.from("no_mint"), market.toBuffer()], PM);
  return {
    market, yesMint, noMint,
    vault: pda([Buffer.from("vault"), market.toBuffer()], PM),
    poolYes: pda([Buffer.from("pool_yes"), market.toBuffer()], PM),
    poolNo: pda([Buffer.from("pool_no"), market.toBuffer()], PM),
    yesMeta: md(yesMint), noMeta: md(noMint),
  };
}

// ---- canopy_cover PDAs + instructions ----
export const coverAuthority = () => pda([Buffer.from("cover_authority")], COVER);
export const coverConfig = () => pda([Buffer.from("config")], COVER);
export const coverMarketPda = (market) => pda([Buffer.from("cover"), market.toBuffer()], COVER);

export const COMPARATOR = { BELOW: 0, ABOVE: 1 };
export const STATUS = ["OPEN", "RESOLVED", "UNRESOLVED", "ADMIN_RESOLVED"];

export function ixInitializeConfig(admin) {
  return new TransactionInstruction({
    programId: COVER,
    keys: [meta(admin, true, true), meta(coverConfig(), true), meta(SystemProgram.programId)],
    data: disc("initialize_config"),
  });
}

export function ixCreateCoverMarket(admin, collateralMint, a) {
  const p = marketPdas(a.marketId);
  const keys = [
    meta(admin, true, true), meta(coverConfig()), meta(coverMarketPda(p.market), true), meta(coverAuthority(), true),
    meta(p.market, true), meta(collateralMint), meta(p.yesMint, true), meta(p.noMint, true), meta(p.vault, true),
    meta(p.poolYes, true), meta(p.poolNo, true), meta(p.yesMeta, true), meta(p.noMeta, true), meta(METAPLEX),
    meta(SystemProgram.programId), meta(TOKEN_PROGRAM_ID), meta(SYSVAR_RENT_PUBKEY), meta(PM),
  ];
  const data = Buffer.concat([
    disc("create_cover_market"), p.idLe, i64(a.endTs), str(a.name), u16(a.initialPriceBps),
    feedIdBytes(a.feedId), u8(a.comparator), i64(a.strike), i32(a.expo), i64(a.windowSecs), u64(a.maxConfBps), str(a.label),
  ]);
  return { ix: new TransactionInstruction({ programId: COVER, keys, data }), pdas: p };
}

// Permissionless: any wallet creates a Cover market (creator pays rent; window 300s / max conf 50 bps are fixed on-chain).
export function ixCreateUserMarket(creator, collateralMint, a) {
  const p = marketPdas(a.marketId);
  const keys = [
    meta(creator, true, true), meta(coverMarketPda(p.market), true), meta(coverAuthority(), true),
    meta(p.market, true), meta(collateralMint), meta(p.yesMint, true), meta(p.noMint, true), meta(p.vault, true),
    meta(p.poolYes, true), meta(p.poolNo, true), meta(p.yesMeta, true), meta(p.noMeta, true), meta(METAPLEX),
    meta(SystemProgram.programId), meta(TOKEN_PROGRAM_ID), meta(SYSVAR_RENT_PUBKEY), meta(PM), meta(new PublicKey(a.pushAccount)),
  ];
  const data = Buffer.concat([
    disc("create_user_market"), p.idLe, i64(a.endTs), str(a.name), u16(a.initialPriceBps),
    feedIdBytes(a.feedId), u8(a.comparator), i64(a.strike), i32(a.expo), str(a.label),
  ]);
  return { ix: new TransactionInstruction({ programId: COVER, keys, data }), pdas: p };
}

export function ixResolve(market, pushAccount) {
  return new TransactionInstruction({
    programId: COVER,
    keys: [meta(coverMarketPda(market), true), meta(coverAuthority()), meta(market, true), meta(pushAccount), meta(PM)],
    data: disc("resolve"),
  });
}
export function ixMarkUnresolved(coverMarket) {
  return new TransactionInstruction({ programId: COVER, keys: [meta(coverMarket, true)], data: disc("mark_unresolved") });
}

// CoverMarket layout (programs/canopy_cover/src/lib.rs).
export function decodeCoverMarket(d) {
  if (Buffer.compare(d.subarray(0, 8), accDisc("CoverMarket")) !== 0) return null;
  let o = 8;
  const pk = () => { const v = new PublicKey(d.subarray(o, o + 32)); o += 32; return v; };
  const pmMarket = pk();
  const feedId = "0x" + d.subarray(o, o + 32).toString("hex"); o += 32;
  const comparator = d[o]; o += 1;
  const strike = d.readBigInt64LE(o); o += 8;
  const expo = d.readInt32LE(o); o += 4;
  const expiry = Number(d.readBigInt64LE(o)); o += 8;
  const windowSecs = Number(d.readBigInt64LE(o)); o += 8;
  const maxConfBps = Number(d.readBigUInt64LE(o)); o += 8;
  const status = d[o]; o += 1;
  const yesWon = d[o] === 1; o += 1;
  const resolvedPrice = d.readBigInt64LE(o); o += 8;
  const resolvedConf = d.readBigUInt64LE(o); o += 8;
  const resolvedPublishTime = Number(d.readBigInt64LE(o)); o += 8;
  const len = d.readUInt32LE(o); o += 4;
  const label = d.subarray(o, o + len).toString("utf8");
  return { pmMarket, feedId, comparator, strike, expo, expiry, windowSecs, maxConfBps, status, statusName: STATUS[status], yesWon, resolvedPrice, resolvedConf, resolvedPublishTime, label };
}

export async function fetchCoverMarkets(conn) {
  const accs = await conn.getProgramAccounts(COVER, {
    filters: [{ memcmp: { offset: 0, bytes: (await import("bs58")).default.encode(accDisc("CoverMarket")) } }],
  });
  return accs.map((a) => ({ address: a.pubkey, ...decodeCoverMarket(a.account.data) })).filter((x) => x.pmMarket);
}

// ---- pm-AMM user instructions (accounts per Sprint 20 IDL; S1 buy/claim) ----
export function pmIx(name, keys, data) {
  return new TransactionInstruction({ programId: PM, keys, data: Buffer.concat([disc(name), data ?? Buffer.alloc(0)]) });
}
export function userAtas(owner, collateralMint, p) {
  return {
    collateral: getAssociatedTokenAddressSync(collateralMint, owner, true),
    yes: getAssociatedTokenAddressSync(p.yesMint, owner, true),
    no: getAssociatedTokenAddressSync(p.noMint, owner, true),
  };
}

export async function send(conn, signers, ixs, label, { expectFail = false, quiet = false } = {}) {
  const tx = new Transaction().add(CU(), ...ixs);
  let sig;
  try {
    sig = await sendAndConfirmTransaction(conn, tx, signers, { commitment: "confirmed" });
  } catch (e) {
    const logs = e.logs ?? e.transactionLogs ?? [];
    if (!expectFail) { console.error(`${label} FAILED: ${e.message}`); logs.forEach((l) => console.error("   | " + l)); throw e; }
    log(`${label}: failed as expected → ${logs.find((l) => l.includes("AnchorError")) ?? e.message}`);
    return null;
  }
  if (!quiet || expectFail) {
    const t = await conn.getTransaction(sig, { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
    const logs = (t?.meta?.logMessages ?? []).filter((l) => /COVER|POOL|Program log: (Market|AnchorError)/.test(l));
    log(`${expectFail ? "UNEXPECTED SUCCESS " : ""}${label}: ${sig}`); logs.forEach((l) => console.log("   | " + l));
  }
  if (expectFail) throw new Error(`${label} should have failed but succeeded: ${sig}`);
  return sig;
}

export function saveConfig(patch) {
  const next = { ...CFG, ...patch };
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(next, null, 2) + "\n");
  Object.assign(CFG, patch);
}

// Account orders below are copied from idls/pm_amm.json (Sprint 20). YesNoDirection: YesToNo=0, NoToYes=1.
export function ixMintPair(owner, collateralMint, p, atas, amount) {
  return pmIx("mint_pair", [meta(owner, true, true), meta(p.market), meta(collateralMint), meta(p.yesMint, true), meta(p.noMint, true),
    meta(p.vault, true), meta(atas.collateral, true), meta(atas.yes, true), meta(atas.no, true), meta(TOKEN_PROGRAM_ID)], u64(amount));
}
export function ixSwapNoToYes(owner, p, atas, amountIn, minOut) {
  return pmIx("swap_yes_no", [meta(owner, true, true), meta(p.market, true), meta(p.yesMint), meta(p.noMint), meta(p.poolYes, true),
    meta(p.poolNo, true), meta(atas.yes, true), meta(atas.no, true), meta(TOKEN_PROGRAM_ID)], Buffer.concat([u8(1), u64(amountIn), u64(minOut)]));
}
export function ixClaimWinnings(owner, collateralMint, p, atas) {
  return pmIx("claim_winnings", [meta(owner, true, true), meta(p.market), meta(collateralMint), meta(p.yesMint, true), meta(p.noMint, true),
    meta(p.vault, true), meta(atas.yes, true), meta(atas.no, true), meta(atas.collateral, true), meta(TOKEN_PROGRAM_ID)], u64(0));
}
export function ixDepositLiquidity(owner, collateralMint, p, atas, amount, budget) {
  const lp = pda([Buffer.from("lp"), p.market.toBuffer(), owner.toBuffer()], PM);
  return pmIx("deposit_liquidity", [meta(owner, true, true), meta(p.market, true), meta(collateralMint), meta(p.yesMint, true), meta(p.noMint, true),
    meta(p.vault, true), meta(p.poolYes, true), meta(p.poolNo, true), meta(atas.collateral, true), meta(atas.yes, true), meta(atas.no, true),
    meta(lp, true), meta(SystemProgram.programId), meta(TOKEN_PROGRAM_ID)], Buffer.concat([u64(amount), u64(budget)]));
}

// ---- canopy_pool (programs/canopy_pool/src/lib.rs) ----
export const POOL = new PublicKey(CFG.poolProgram);
export const poolPda = (creator, poolId) => pda([Buffer.from("pool"), creator.toBuffer(), u64(poolId)], POOL);
export const vaultAuthPda = (pool) => pda([Buffer.from("vault_auth"), pool.toBuffer()], POOL);
export const memberPda = (pool, wallet) => pda([Buffer.from("member"), pool.toBuffer(), wallet.toBuffer()], POOL);
const poolIx = (name, keys, data) => new TransactionInstruction({ programId: POOL, keys, data: Buffer.concat([disc(name), data ?? Buffer.alloc(0)]) });

export function ixCreatePool(creator, poolId, name, thresholdBps, collateralMint) {
  const pool = poolPda(creator, poolId);
  const auth = vaultAuthPda(pool);
  const vaultUsdc = getAssociatedTokenAddressSync(collateralMint, auth, true);
  return { pool, auth, vaultUsdc, ix: poolIx("create_pool", [meta(creator, true, true), meta(pool, true), meta(auth, true), meta(vaultUsdc), meta(collateralMint), meta(SystemProgram.programId)],
    Buffer.concat([u64(poolId), str(name), u16(thresholdBps)])) };
}
export const ixJoin = (wallet, pool) => poolIx("join", [meta(wallet, true, true), meta(pool, true), meta(memberPda(pool, wallet), true), meta(SystemProgram.programId)]);
function moneyKeys(wallet, pool, collateralMint) {
  const auth = vaultAuthPda(pool);
  return [meta(wallet, false, true), meta(pool, true), meta(memberPda(pool, wallet), true), meta(auth),
    meta(getAssociatedTokenAddressSync(collateralMint, auth, true), true), meta(getAssociatedTokenAddressSync(collateralMint, wallet, true), true), meta(TOKEN_PROGRAM_ID)];
}
export const ixDeposit = (wallet, pool, mint, amount) => poolIx("deposit", moneyKeys(wallet, pool, mint), u64(amount));
export const ixWithdraw = (wallet, pool, mint, shares) => poolIx("withdraw", moneyKeys(wallet, pool, mint), u64(shares));
export const ixPropose = (wallet, pool, market, amount, minOut) => poolIx("propose", [meta(wallet, false, true), meta(pool, true), meta(memberPda(pool, wallet), true), meta(market)], Buffer.concat([u64(amount), u64(minOut)]));
export const ixVote = (wallet, pool) => poolIx("vote", [meta(wallet, false, true), meta(pool, true), meta(memberPda(pool, wallet), true)]);
export const ixCancel = (wallet, pool) => poolIx("cancel", [meta(wallet, false, true), meta(pool, true)]);
function tradeKeys(pool, mint, p) {
  const auth = vaultAuthPda(pool);
  const a = userAtas(auth, mint, p);
  return [meta(pool, true), meta(auth, true), meta(a.collateral, true), meta(a.yes, true), meta(a.no, true), meta(p.market, true), meta(mint),
    meta(p.yesMint, true), meta(p.noMint, true), meta(p.vault, true), meta(p.poolYes, true), meta(p.poolNo, true), meta(TOKEN_PROGRAM_ID), meta(PM)];
}
export const ixExecute = (pool, mint, p) => poolIx("execute", tradeKeys(pool, mint, p));
export const ixPoolClaim = (pool, mint, p) => poolIx("claim", tradeKeys(pool, mint, p));

// Pool account layout (lib.rs `Pool`).
export function decodePool(d) {
  if (Buffer.compare(d.subarray(0, 8), accDisc("Pool")) !== 0) return null;
  let o = 8; const pk = () => { const v = new PublicKey(d.subarray(o, o + 32)); o += 32; return v; };
  const creator = pk(); const poolId = d.readBigUInt64LE(o); o += 8; const collateralMint = pk(); const vaultUsdc = pk();
  const nl = d.readUInt32LE(o); o += 4; const name = d.subarray(o, o + nl).toString("utf8"); o += nl;
  const thresholdBps = d.readUInt16LE(o); o += 2; const state = d[o]; o += 1;
  const totalShares = d.readBigUInt64LE(o); o += 8; const usdc = d.readBigUInt64LE(o); o += 8; const memberCount = d.readUInt32LE(o); o += 4;
  const proposalId = d.readBigUInt64LE(o); o += 8; const proposer = pk(); const propMarket = pk();
  const propAmount = d.readBigUInt64LE(o); o += 8; const propMinOut = d.readBigUInt64LE(o); o += 8; const propYesShares = d.readBigUInt64LE(o); o += 8;
  const positionMarket = pk();
  return { creator, poolId, collateralMint, vaultUsdc, name, thresholdBps, state, stateName: ["IDLE", "PROPOSED", "HOLDING"][state], totalShares, usdc, memberCount,
    proposalId, proposer, propMarket, propAmount, propMinOut, propYesShares, positionMarket };
}
export async function fetchPools(conn) {
  const accs = await conn.getProgramAccounts(POOL, { filters: [{ memcmp: { offset: 0, bytes: (await import("bs58")).default.encode(accDisc("Pool")) } }] });
  return accs.map((a) => ({ address: a.pubkey, ...decodePool(a.account.data) })).filter((x) => x.creator);
}
export function decodeMember(d) {
  if (Buffer.compare(d.subarray(0, 8), accDisc("Member")) !== 0) return null;
  return { pool: new PublicKey(d.subarray(8, 40)), wallet: new PublicKey(d.subarray(40, 72)), shares: d.readBigUInt64LE(72), lastVoted: d.readBigUInt64LE(80) };
}
