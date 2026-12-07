// S4 spike client — exercises the throwaway canopy_spike program on devnet.
//  1. read_price (Pyth in-tx)                     — S2 gate
//  2. create_market via CPI, PDA = pm-AMM authority — Path A
//  3. resolve_from_pyth before expiry → must FAIL  — rule check
//  4. vault_buy_yes via CPI, PDA-owned vault       — S4
//  5. resolve_from_pyth after expiry via CPI       — Path A
//  6. vault_claim via CPI                          — S4
// Run inside WSL2: RPC_URL=... LP_KEYPAIR=... SPIKE_PROGRAM_ID=... node scripts/spikes/s4_spike.mjs

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import anchorPkg from "@anchor-lang/core";
import {
  Connection, Keypair, PublicKey, SystemProgram, Transaction, TransactionInstruction, LAMPORTS_PER_SOL,
  ComputeBudgetProgram, SYSVAR_RENT_PUBKEY, sendAndConfirmTransaction,
} from "@solana/web3.js";
import { createMint, getOrCreateAssociatedTokenAccount, mintTo, getAccount, TOKEN_PROGRAM_ID } from "@solana/spl-token";

const anchor = anchorPkg.default ?? anchorPkg;
const { AnchorProvider, Program, BN } = anchor;
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const PM_IDL = JSON.parse(fs.readFileSync(path.join(ROOT, "docs/spikes/s1/pm_amm_sprint20_idl.json"), "utf8"));
const PM = new PublicKey(PM_IDL.address);
const METAPLEX = new PublicKey("metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s"); // vendor app/src/app/create/page.tsx:66
// SOL/USD feed + devnet push account (shard 0) — docs/spikes/S2.md §3
const SOL_FEED = "0xef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d";
const SOL_PUSH = new PublicKey("7UVimffxr9ow1uXYxsr4LHAcV58mLzhmwaeKvJ1pjLiE");

const { RPC_URL, LP_KEYPAIR, SPIKE_PROGRAM_ID } = process.env;
if (!RPC_URL || !LP_KEYPAIR || !SPIKE_PROGRAM_ID) throw new Error("Set RPC_URL, LP_KEYPAIR, SPIKE_PROGRAM_ID");
const SPIKE = new PublicKey(SPIKE_PROGRAM_ID);
const DURATION = Number(process.env.DURATION_SECS ?? 330);
const WINDOW = Number(process.env.WINDOW_SECS ?? 120);

const log = (...a) => console.log(new Date().toISOString(), ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fmt = (raw) => (Number(raw) / 1e6).toFixed(6);
const pda = (seeds, prog) => PublicKey.findProgramAddressSync(seeds, prog)[0];
const disc = (name) => crypto.createHash("sha256").update(`global:${name}`).digest().subarray(0, 8);
const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b; };
const u64 = (n) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; };
const i64 = (n) => { const b = Buffer.alloc(8); b.writeBigInt64LE(BigInt(n)); return b; };
const str = (s) => { const d = Buffer.from(s, "utf8"); return Buffer.concat([Buffer.from(Uint32Array.of(d.length).buffer), d]); };
const bool = (v) => Buffer.from([v ? 1 : 0]);
const CU = () => ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 });
const m = (pubkey, isWritable = false) => ({ pubkey, isSigner: false, isWritable });

// Self-check: Anchor discriminator scheme against the verified pm-AMM IDL before trusting it for our program.
for (const ix of PM_IDL.instructions) {
  if (Buffer.compare(disc(ix.name), Buffer.from(ix.discriminator)) !== 0) throw new Error("discriminator scheme mismatch: " + ix.name);
}

function decodePriceUpdateV2(d) { // per pyth receiver IDL v0.2.1 (docs/spikes/S2.md §1)
  let o = 8 + 32; const tag = d[o]; o += tag === 0 ? 2 : 1;
  o += 32; const price = d.readBigInt64LE(o); o += 8; const conf = d.readBigUInt64LE(o); o += 8;
  const expo = d.readInt32LE(o); o += 4; const publishTime = Number(d.readBigInt64LE(o));
  return { full: tag === 1, price, conf, expo, publishTime };
}

async function send(conn, payer, ixs, label, expectFail = false) {
  const tx = new Transaction().add(CU(), ...ixs);
  try {
    const sig = await sendAndConfirmTransaction(conn, tx, [payer], { commitment: "confirmed" });
    const t = await conn.getTransaction(sig, { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
    const logs = (t?.meta?.logMessages ?? []).filter((l) => /PYTH|RESOLVE|Program log: (Instruction|Market|AnchorError)|consumed .* of 1400000/.test(l));
    log(`${expectFail ? "UNEXPECTED SUCCESS " : ""}${label}: ${sig}`); logs.forEach((l) => console.log("   | " + l));
    if (expectFail) throw new Error(label + " should have failed");
    return sig;
  } catch (e) {
    if (!expectFail) { console.error(`${label} FAILED: ${e.message}`); (e.logs ?? e.transactionLogs ?? []).forEach((l) => console.error("   | " + l)); throw e; }
    const logs = e.logs ?? e.transactionLogs ?? [];
    const why = logs.find((l) => l.includes("AnchorError")) ?? e.message;
    log(`${label}: failed as expected → ${why}`);
    return null;
  }
}

async function main() {
  const conn = new Connection(RPC_URL, "confirmed");
  const payer = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(LP_KEYPAIR, "utf8"))));
  const pmProg = new Program(PM_IDL, new AnchorProvider(conn, {
    publicKey: payer.publicKey, payer,
    signTransaction: async (t) => { t.partialSign(payer); return t; },
    signAllTransactions: async (ts) => { ts.forEach((t) => t.partialSign(payer)); return ts; },
  }, { commitment: "confirmed" }));
  const sigs = {};
  const coverAuth = pda([Buffer.from("cover_authority")], SPIKE);
  const poolVault = pda([Buffer.from("pool_vault")], SPIKE);
  log("spike program", SPIKE.toBase58(), "cover_authority PDA", coverAuth.toBase58(), "pool_vault PDA", poolVault.toBase58());
  log("payer SOL", (await conn.getBalance(payer.publicKey)) / LAMPORTS_PER_SOL);

  // 1. read_price
  sigs.readPrice = await send(conn, payer, [new TransactionInstruction({
    programId: SPIKE, keys: [m(SOL_PUSH)], data: Buffer.concat([disc("read_price"), str(SOL_FEED), u64(120)]),
  })], "read_price (Pyth SOL/USD in-tx)");

  // Fund PDAs (system-owned, no data)
  for (const [k, sol] of [[coverAuth, 0.15], [poolVault, 0.01]]) {
    if ((await conn.getBalance(k)) < sol * LAMPORTS_PER_SOL / 2) {
      const s = await sendAndConfirmTransaction(conn, new Transaction().add(SystemProgram.transfer({ fromPubkey: payer.publicKey, toPubkey: k, lamports: Math.round(sol * LAMPORTS_PER_SOL) })), [payer]);
      log(`fund ${k.toBase58()} ${sol} SOL`, s);
    }
  }

  // Test collateral
  const usdc = await createMint(conn, payer, payer.publicKey, null, 6);
  const payerUsdc = await getOrCreateAssociatedTokenAccount(conn, payer, usdc, payer.publicKey);
  const vaultUsdc = await getOrCreateAssociatedTokenAccount(conn, payer, usdc, poolVault, true);
  await mintTo(conn, payer, usdc, payerUsdc.address, payer, 100_000_000n);
  await mintTo(conn, payer, usdc, vaultUsdc.address, payer, 20_000_000n);
  log("test-USDC", usdc.toBase58(), "vault USDC ATA", vaultUsdc.address.toBase58());

  // 2. create_market via CPI (authority = cover_authority PDA)
  const marketId = BigInt(Date.now());
  const idLe = u64(marketId);
  const market = pda([Buffer.from("market"), idLe], PM);
  const yesMint = pda([Buffer.from("yes_mint"), market.toBuffer()], PM);
  const noMint = pda([Buffer.from("no_mint"), market.toBuffer()], PM);
  const vault = pda([Buffer.from("vault"), market.toBuffer()], PM);
  const poolYes = pda([Buffer.from("pool_yes"), market.toBuffer()], PM);
  const poolNo = pda([Buffer.from("pool_no"), market.toBuffer()], PM);
  const meta = (mint) => pda([Buffer.from("metadata"), METAPLEX.toBuffer(), mint.toBuffer()], METAPLEX);
  const spot = decodePriceUpdateV2((await conn.getAccountInfo(SOL_PUSH)).data);
  const strike = spot.price; // strike = spot at creation (same exponent as feed)
  const endTs = Math.floor(Date.now() / 1000) + DURATION;
  log(`SOL spot at creation ${spot.price} (expo ${spot.expo}) → strike ${strike}, comparator BELOW, end_ts ${endTs}`);
  sigs.createMarket = await send(conn, payer, [new TransactionInstruction({
    programId: SPIKE,
    keys: [m(coverAuth, true), m(market, true), m(usdc), m(yesMint, true), m(noMint, true), m(vault, true), m(poolYes, true), m(poolNo, true),
      m(meta(yesMint), true), m(meta(noMint), true), m(METAPLEX), m(SystemProgram.programId), m(TOKEN_PROGRAM_ID), m(SYSVAR_RENT_PUBKEY), m(PM)],
    data: Buffer.concat([disc("create_market"), idLe, i64(endTs), str("CANOPY S4 PATH A"), u16(5000)]),
  })], "create_market (CPI initialize_market, PDA authority)");
  const mk = await pmProg.account.market.fetch(market);
  log(`market ${market.toBase58()} authority ${mk.authority.toBase58()} == cover_authority PDA? ${mk.authority.equals(coverAuth)}`);

  // Seed liquidity (payer as LP, direct pm-AMM call — same as S1)
  const payerYes = await getOrCreateAssociatedTokenAccount(conn, payer, yesMint, payer.publicKey);
  const payerNo = await getOrCreateAssociatedTokenAccount(conn, payer, noMint, payer.publicKey);
  const lpPosition = pda([Buffer.from("lp"), market.toBuffer(), payer.publicKey.toBuffer()], PM);
  sigs.deposit = await pmProg.methods.depositLiquidity(new BN(100_000_000), new BN(100_000_000)).accountsPartial({
    signer: payer.publicKey, market, collateralMint: usdc, yesMint, noMint, vault, poolYes, poolNo,
    userCollateral: payerUsdc.address, userYes: payerYes.address, userNo: payerNo.address, lpPosition,
  }).preInstructions([CU()]).rpc();
  log("deposit_liquidity 100", sigs.deposit);

  // 3. resolve before expiry must fail
  const resolveIx = () => new TransactionInstruction({
    programId: SPIKE, keys: [m(coverAuth), m(market, true), m(SOL_PUSH), m(PM)],
    data: Buffer.concat([disc("resolve_from_pyth"), str(SOL_FEED), i64(strike), bool(false), i64(WINDOW), u64(50)]), // max conf 0.5%
  });
  sigs.resolveEarly = await send(conn, payer, [resolveIx()], "resolve_from_pyth BEFORE expiry (negative test)", true);

  // 4. vault buys YES via CPI
  const vaultYes = await getOrCreateAssociatedTokenAccount(conn, payer, yesMint, poolVault, true);
  const vaultNo = await getOrCreateAssociatedTokenAccount(conn, payer, noMint, poolVault, true);
  const vaultKeys = [m(poolVault, true), m(market, true), m(usdc), m(yesMint, true), m(noMint, true), m(vault, true), m(poolYes, true), m(poolNo, true),
    m(vaultUsdc.address, true), m(vaultYes.address, true), m(vaultNo.address, true), m(TOKEN_PROGRAM_ID), m(PM)];
  sigs.vaultBuyYes = await send(conn, payer, [new TransactionInstruction({
    programId: SPIKE, keys: vaultKeys, data: Buffer.concat([disc("vault_buy_yes"), u64(10_000_000), u64(1)]),
  })], "vault_buy_yes 10 (CPI mint_pair + swap_yes_no, PDA signer)");
  log(`vault holds ${fmt((await getAccount(conn, vaultYes.address)).amount)} YES, ${fmt((await getAccount(conn, vaultUsdc.address)).amount)} test-USDC`);

  // 5. wait until the push account publishes at/after expiry, then resolve
  for (;;) {
    const p = decodePriceUpdateV2((await conn.getAccountInfo(SOL_PUSH)).data);
    const chain = await conn.getBlockTime(await conn.getSlot());
    if (p.publishTime >= endTs && chain >= endTs) { log(`push publish_time ${p.publishTime} ≥ end_ts ${endTs}; price ${p.price}`); break; }
    log(`waiting… chain ${chain}, push publish_time ${p.publishTime}, end_ts ${endTs}`);
    await sleep(15_000);
  }
  sigs.resolveFromPyth = await send(conn, payer, [resolveIx()], "resolve_from_pyth AFTER expiry (CPI resolve_market, PDA signer)");
  const mk2 = await pmProg.account.market.fetch(market);
  log(`market resolved=${mk2.resolved} winning_side=${mk2.winningSide} (1=Yes, 2=No)`);

  // 6. vault claims
  const before = (await getAccount(conn, vaultUsdc.address)).amount;
  sigs.vaultClaim = await send(conn, payer, [new TransactionInstruction({ programId: SPIKE, keys: vaultKeys, data: disc("vault_claim") })], "vault_claim (CPI claim_winnings, PDA signer)");
  const after = (await getAccount(conn, vaultUsdc.address)).amount;
  log(`vault test-USDC ${fmt(before)} → ${fmt(after)} (paid 10 for cover)`);

  console.log("RESULT " + JSON.stringify({ spikeProgram: SPIKE.toBase58(), coverAuthority: coverAuth.toBase58(), poolVault: poolVault.toBase58(),
    market: market.toBase58(), strike: strike.toString(), endTs, sigs }, null, 2));
}

main().catch((e) => { console.error("FAILED:", e.message ?? e); process.exit(1); });
