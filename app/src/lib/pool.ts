// Browser client for Canopy Pools (programs/canopy_pool). Discriminators = sha256("global:<ix>" | "account:<Name>")[0..8],
// account orders mirror scripts/lib/canopy.mjs (exercised on devnet by scripts/pool-run.mjs).
import { Buffer } from "buffer";
import {
  ComputeBudgetProgram, Connection, PublicKey, SystemProgram, Transaction, TransactionInstruction, TransactionMessage, VersionedTransaction, type AccountMeta,
} from "@solana/web3.js";
import { AccountLayout, TOKEN_PROGRAM_ID, createAssociatedTokenAccountIdempotentInstruction, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { CFG, PM, collateralMint, pdasFromMarket, type MarketPdas } from "./canopy";

export const POOL_PROGRAM = new PublicKey((CFG as { poolProgram?: string }).poolProgram ?? PublicKey.default);
const D = {
  createPool: [233, 146, 209, 142, 207, 104, 64, 188], join: [206, 55, 2, 106, 113, 220, 17, 163],
  deposit: [242, 35, 198, 137, 82, 225, 242, 182], withdraw: [183, 18, 70, 156, 148, 109, 161, 34],
  propose: [93, 253, 82, 168, 118, 33, 102, 90], vote: [227, 110, 155, 23, 136, 126, 172, 25],
  cancel: [232, 219, 223, 41, 219, 236, 220, 190], execute: [130, 221, 242, 154, 13, 193, 189, 29],
  claim: [62, 198, 214, 193, 213, 159, 108, 210], accPool: [241, 154, 109, 4, 17, 177, 109, 188], accMember: [54, 19, 162, 21, 29, 166, 17, 198],
  mintPair: [19, 149, 94, 110, 181, 186, 33, 107], swapYesNo: [169, 106, 120, 195, 169, 11, 252, 52],
};
const u16 = (n: number) => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b; };
const u64 = (n: bigint | number) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; };
const str = (s: string) => { const d = Buffer.from(s, "utf8"); const l = Buffer.alloc(4); l.writeUInt32LE(d.length); return Buffer.concat([l, d]); };
const m = (pubkey: PublicKey, isWritable = false, isSigner = false): AccountMeta => ({ pubkey, isSigner, isWritable });
const pda = (seeds: Buffer[], prog: PublicKey) => PublicKey.findProgramAddressSync(seeds, prog)[0];
const ix = (disc: number[], keys: AccountMeta[], data: Buffer = Buffer.alloc(0)) =>
  new TransactionInstruction({ programId: POOL_PROGRAM, keys, data: Buffer.concat([Buffer.from(disc), data]) });
const cu = () => ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 });

export const poolPda = (creator: PublicKey, poolId: bigint) => pda([Buffer.from("pool"), creator.toBuffer(), u64(poolId)], POOL_PROGRAM);
export const vaultAuthPda = (pool: PublicKey) => pda([Buffer.from("vault_auth"), pool.toBuffer()], POOL_PROGRAM);
export const memberPda = (pool: PublicKey, wallet: PublicKey) => pda([Buffer.from("member"), pool.toBuffer(), wallet.toBuffer()], POOL_PROGRAM);
const ata = (mint: PublicKey, owner: PublicKey) => getAssociatedTokenAddressSync(mint, owner, true);

export const POOL_STATES = ["IDLE", "PROPOSED", "HOLDING"] as const;
export interface Pool {
  address: PublicKey; creator: PublicKey; poolId: bigint; collateralMint: PublicKey; vaultUsdc: PublicKey; name: string;
  thresholdBps: number; state: (typeof POOL_STATES)[number]; totalShares: bigint; usdc: bigint; memberCount: number;
  proposalId: bigint; proposer: PublicKey; propMarket: PublicKey; propAmount: bigint; propMinOut: bigint; propYesShares: bigint; positionMarket: PublicKey;
}
export interface Member { pool: PublicKey; wallet: PublicKey; shares: bigint; lastVoted: bigint }

export function decodePool(address: PublicKey, d: Buffer): Pool | null {
  if (!D.accPool.every((v, i) => d[i] === v)) return null;
  let o = 8; const pk = () => { const v = new PublicKey(d.subarray(o, o + 32)); o += 32; return v; };
  const creator = pk(); const poolId = d.readBigUInt64LE(o); o += 8; const cmint = pk(); const vaultUsdc = pk();
  const nl = d.readUInt32LE(o); o += 4; const name = d.subarray(o, o + nl).toString("utf8"); o += nl;
  const thresholdBps = d.readUInt16LE(o); o += 2; const state = POOL_STATES[d[o]] ?? "IDLE"; o += 1;
  const totalShares = d.readBigUInt64LE(o); o += 8; const usdc = d.readBigUInt64LE(o); o += 8; const memberCount = d.readUInt32LE(o); o += 4;
  const proposalId = d.readBigUInt64LE(o); o += 8; const proposer = pk(); const propMarket = pk();
  const propAmount = d.readBigUInt64LE(o); o += 8; const propMinOut = d.readBigUInt64LE(o); o += 8; const propYesShares = d.readBigUInt64LE(o); o += 8;
  const positionMarket = pk();
  return { address, creator, poolId, collateralMint: cmint, vaultUsdc, name, thresholdBps, state, totalShares, usdc, memberCount,
    proposalId, proposer, propMarket, propAmount, propMinOut, propYesShares, positionMarket };
}
export function decodeMember(d: Buffer): Member | null {
  if (!D.accMember.every((v, i) => d[i] === v)) return null;
  return { pool: new PublicKey(d.subarray(8, 40)), wallet: new PublicKey(d.subarray(40, 72)), shares: d.readBigUInt64LE(72), lastVoted: d.readBigUInt64LE(80) };
}
export async function fetchPool(conn: Connection, address: PublicKey) {
  const a = await conn.getAccountInfo(address);
  return a ? decodePool(address, Buffer.from(a.data)) : null;
}
export async function fetchMember(conn: Connection, pool: PublicKey, wallet: PublicKey) {
  const a = await conn.getAccountInfo(memberPda(pool, wallet));
  return a ? decodeMember(Buffer.from(a.data)) : null;
}

// ---- transactions ----
export function createPoolTx(creator: PublicKey, name: string, thresholdBps: number) {
  const mint = collateralMint();
  const poolId = BigInt(Date.now());
  const pool = poolPda(creator, poolId);
  const auth = vaultAuthPda(pool);
  const vaultUsdc = ata(mint, auth);
  const tx = new Transaction().add(
    createAssociatedTokenAccountIdempotentInstruction(creator, vaultUsdc, auth, mint),
    ix(D.createPool, [m(creator, true, true), m(pool, true), m(auth, true), m(vaultUsdc), m(mint), m(SystemProgram.programId)],
      Buffer.concat([u64(poolId), str(name), u16(thresholdBps)])),
  );
  return { tx, pool };
}
function moneyKeys(wallet: PublicKey, pool: PublicKey) {
  const mint = collateralMint(); const auth = vaultAuthPda(pool);
  return [m(wallet, false, true), m(pool, true), m(memberPda(pool, wallet), true), m(auth), m(ata(mint, auth), true), m(ata(mint, wallet), true), m(TOKEN_PROGRAM_ID)];
}
export function depositTx(wallet: PublicKey, pool: PublicKey, amount: bigint, needsJoin: boolean) {
  const tx = new Transaction();
  if (needsJoin) tx.add(ix(D.join, [m(wallet, true, true), m(pool, true), m(memberPda(pool, wallet), true), m(SystemProgram.programId)]));
  return tx.add(ix(D.deposit, moneyKeys(wallet, pool), u64(amount)));
}
export const withdrawTx = (wallet: PublicKey, pool: PublicKey, shares: bigint) => new Transaction().add(ix(D.withdraw, moneyKeys(wallet, pool), u64(shares)));
export const voteTx = (wallet: PublicKey, pool: PublicKey) =>
  new Transaction().add(ix(D.vote, [m(wallet, false, true), m(pool, true), m(memberPda(pool, wallet), true)]));
export const cancelTx = (wallet: PublicKey, pool: PublicKey) => new Transaction().add(ix(D.cancel, [m(wallet, false, true), m(pool, true)]));

function vaultOutcomeAtas(pool: PublicKey, p: MarketPdas) {
  const auth = vaultAuthPda(pool);
  return { auth, usdc: ata(collateralMint(), auth), yes: ata(p.yesMint, auth), no: ata(p.noMint, auth) };
}
/** Propose + create the vault's YES/NO token accounts (needed at execute). */
export function proposeTx(wallet: PublicKey, pool: PublicKey, market: PublicKey, amount: bigint, minOut: bigint) {
  const p = pdasFromMarket(market); const v = vaultOutcomeAtas(pool, p);
  return new Transaction().add(
    createAssociatedTokenAccountIdempotentInstruction(wallet, v.yes, v.auth, p.yesMint),
    createAssociatedTokenAccountIdempotentInstruction(wallet, v.no, v.auth, p.noMint),
    ix(D.propose, [m(wallet, false, true), m(pool, true), m(memberPda(pool, wallet), true), m(market)], Buffer.concat([u64(amount), u64(minOut)])),
  );
}
function tradeKeys(pool: PublicKey, market: PublicKey) {
  const p = pdasFromMarket(market); const v = vaultOutcomeAtas(pool, p);
  return [m(pool, true), m(v.auth, true), m(v.usdc, true), m(v.yes, true), m(v.no, true), m(market, true), m(collateralMint()),
    m(p.yesMint, true), m(p.noMint, true), m(p.vault, true), m(p.poolYes, true), m(p.poolNo, true), m(TOKEN_PROGRAM_ID), m(PM)];
}
export const executeTx = (pool: PublicKey, market: PublicKey) => new Transaction().add(cu(), ix(D.execute, tradeKeys(pool, market)));
export const poolClaimTx = (pool: PublicKey, market: PublicKey) => new Transaction().add(cu(), ix(D.claim, tradeKeys(pool, market)));

/** Quote the vault's buy by simulating the exact pm-AMM instructions as the vault authority (signature checks off). */
export async function quoteVaultBuy(conn: Connection, payer: PublicKey, pool: PublicKey, market: PublicKey, amount: bigint) {
  const p = pdasFromMarket(market); const v = vaultOutcomeAtas(pool, p); const mint = collateralMint();
  const ixs = [cu(),
    createAssociatedTokenAccountIdempotentInstruction(payer, v.yes, v.auth, p.yesMint),
    createAssociatedTokenAccountIdempotentInstruction(payer, v.no, v.auth, p.noMint),
    new TransactionInstruction({ programId: PM, data: Buffer.concat([Buffer.from(D.mintPair), u64(amount)]), keys: [m(v.auth, true, true), m(market), m(mint),
      m(p.yesMint, true), m(p.noMint, true), m(p.vault, true), m(v.usdc, true), m(v.yes, true), m(v.no, true), m(TOKEN_PROGRAM_ID)] }),
    new TransactionInstruction({ programId: PM, data: Buffer.concat([Buffer.from(D.swapYesNo), Buffer.from([1]), u64(amount), u64(0)]), keys: [m(v.auth, true, true),
      m(market, true), m(p.yesMint), m(p.noMint), m(p.poolYes, true), m(p.poolNo, true), m(v.yes, true), m(v.no, true), m(TOKEN_PROGRAM_ID)] }),
  ];
  const { blockhash } = await conn.getLatestBlockhash("confirmed");
  const vtx = new VersionedTransaction(new TransactionMessage({ payerKey: payer, recentBlockhash: blockhash, instructions: ixs }).compileToV0Message());
  const sim = await conn.simulateTransaction(vtx, { sigVerify: false, replaceRecentBlockhash: true, accounts: { encoding: "base64", addresses: [v.yes.toBase58()] } });
  if (sim.value.err) throw new Error("Vault quote failed: " + ((sim.value.logs ?? []).find((l) => l.includes("Error")) ?? JSON.stringify(sim.value.err)));
  const acc = sim.value.accounts?.[0];
  if (!acc) throw new Error("Vault quote failed: no simulated account");
  const yesOut = AccountLayout.decode(Buffer.from(acc.data[0], "base64")).amount;
  const swapLeg = yesOut - amount;
  return { yesOut, minOut: swapLeg > 0n ? (swapLeg * 97n) / 100n : 0n };
}

/** Every pool and membership account of the pool program (devnet has few; decoded client-side, no filters needed). */
export async function fetchPoolProgramAccounts(conn: Connection) {
  const accs = await conn.getProgramAccounts(POOL_PROGRAM);
  const pools: Pool[] = []; const members: Member[] = [];
  for (const a of accs) {
    const d = Buffer.from(a.account.data);
    const p = decodePool(a.pubkey, d); if (p) { pools.push(p); continue; }
    const mm = decodeMember(d); if (mm) members.push(mm);
  }
  return { pools, members };
}
