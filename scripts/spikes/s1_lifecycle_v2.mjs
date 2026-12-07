// S1 spike v2 — full pm-AMM lifecycle on devnet against the DEPLOYED "Sprint 20" program.
// v1 (s1_lifecycle.mjs) used the on-chain IDL account and failed: InstructionDidNotDeserialize on
// initialize_market. The deployed binary (slot 458322526) matches vendor/pm-amm/idl/pm_amm.json,
// copied to docs/spikes/s1/pm_amm_sprint20_idl.json. Its Rust source is NOT in the public repo.
//
// Flow: test-USDC mint → initialize_market(initial_price_bps) → deposit_liquidity (simulated first)
// → BUY YES = mint_pair(δ) + swap_yes_no(NoToYes, δ) in ONE tx, quoted by simulating that exact tx
// → wait for expiry → resolve_market (script-chosen side: mechanics test, NOT oracle resolution)
// → claim_winnings (buyer) → claim_lp_residuals + claim_winnings (LP).
//
// Run inside WSL2: RPC_URL=... LP_KEYPAIR=... BUYER_KEYPAIR=... node scripts/spikes/s1_lifecycle_v2.mjs
// No secret is ever printed. Keypair files live outside the repo.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import anchorPkg from "@anchor-lang/core";
import {
  Connection, Keypair, PublicKey, SystemProgram, Transaction, LAMPORTS_PER_SOL, ComputeBudgetProgram,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import { createMint, getOrCreateAssociatedTokenAccount, mintTo, getAccount } from "@solana/spl-token";

const anchor = anchorPkg.default ?? anchorPkg;
const { AnchorProvider, Program, BN } = anchor;

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const IDL = JSON.parse(fs.readFileSync(path.join(ROOT, "docs/spikes/s1/pm_amm_sprint20_idl.json"), "utf8"));
// Metaplex metadata PDA seeds: vendor/pm-amm/app/src/app/create/page.tsx:66-72
const METAPLEX = new PublicKey("metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s");

const RPC_URL = process.env.RPC_URL;
const LP_KP = process.env.LP_KEYPAIR;
const BUYER_KP = process.env.BUYER_KEYPAIR;
const RESOLVE_SIDE = (process.env.RESOLVE_SIDE ?? "yes").toLowerCase();
const DURATION = Number(process.env.DURATION_SECS ?? 330); // older source requires end_ts > now + 300
const INITIAL_PRICE_BPS = Number(process.env.INITIAL_PRICE_BPS ?? 5000);
const SEED_USDC = Number(process.env.SEED_USDC ?? 100);
const BUY_USDC = Number(process.env.BUY_USDC ?? 10);
if (!RPC_URL || !LP_KP || !BUYER_KP) throw new Error("Set RPC_URL, LP_KEYPAIR, BUYER_KEYPAIR");

const U = (n) => new BN(Math.round(n * 1e6));
const fmt = (raw) => (Number(raw) / 1e6).toFixed(6);
const explorer = (sig) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
const log = (...a) => console.log(new Date().toISOString(), ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const loadKeypair = (p) => Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(p, "utf8"))));
const walletFor = (kp) => ({
  publicKey: kp.publicKey, payer: kp,
  signTransaction: async (tx) => { tx.partialSign(kp); return tx; },
  signAllTransactions: async (txs) => { txs.forEach((t) => t.partialSign(kp)); return txs; },
});
const programFor = (conn, kp) => new Program(IDL, new AnchorProvider(conn, walletFor(kp), { commitment: "confirmed" }));
// CU limit as used throughout vendor/pm-amm/anchor/tests/pm_amm.ts (e.g. :117)
const CU = () => ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 });
const pda = (seeds, prog) => PublicKey.findProgramAddressSync(seeds, prog)[0];
const tokenAmountFromRaw = (b64) => Buffer.from(b64, "base64").readBigUInt64LE(64); // SPL token amount @ offset 64

async function simulate(conn, tx, payer, signers, watch = []) {
  tx.feePayer = payer;
  tx.recentBlockhash = (await conn.getLatestBlockhash()).blockhash;
  const sim = await conn.simulateTransaction(tx, signers, watch);
  return sim.value;
}

async function main() {
  const conn = new Connection(RPC_URL, "confirmed");
  const lp = loadKeypair(LP_KP);
  const buyer = loadKeypair(BUYER_KP);
  const programId = new PublicKey(IDL.address);
  const lpProg = programFor(conn, lp);
  const buyerProg = programFor(conn, buyer);
  const sigs = {};

  log("program", programId.toBase58());
  log("LP    ", lp.publicKey.toBase58(), (await conn.getBalance(lp.publicKey)) / LAMPORTS_PER_SOL, "SOL");
  log("buyer ", buyer.publicKey.toBase58(), (await conn.getBalance(buyer.publicKey)) / LAMPORTS_PER_SOL, "SOL");

  if ((await conn.getBalance(buyer.publicKey)) < 0.05 * LAMPORTS_PER_SOL) {
    const tx = new Transaction().add(SystemProgram.transfer({ fromPubkey: lp.publicKey, toPubkey: buyer.publicKey, lamports: 0.1 * LAMPORTS_PER_SOL }));
    sigs.fundBuyer = await sendAndConfirmTransaction(conn, tx, [lp]);
    log("fund buyer 0.1 SOL", sigs.fundBuyer);
  }

  // 1. Test collateral mint (6 decimals). Labelled TEST USDC.
  const collateralMint = await createMint(conn, lp, lp.publicKey, null, 6);
  log("test-USDC mint", collateralMint.toBase58());
  const lpUsdc = await getOrCreateAssociatedTokenAccount(conn, lp, collateralMint, lp.publicKey);
  const buyerUsdc = await getOrCreateAssociatedTokenAccount(conn, lp, collateralMint, buyer.publicKey);
  await mintTo(conn, lp, collateralMint, lpUsdc.address, lp, BigInt(SEED_USDC * 1e6));
  await mintTo(conn, lp, collateralMint, buyerUsdc.address, lp, BigInt(BUY_USDC * 2 * 1e6));

  // 2. initialize_market (Sprint 20 args incl. initial_price_bps; pool_yes/pool_no PDAs)
  const marketId = new BN(Date.now());
  const market = pda([Buffer.from("market"), marketId.toArrayLike(Buffer, "le", 8)], programId);
  const yesMint = pda([Buffer.from("yes_mint"), market.toBuffer()], programId);
  const noMint = pda([Buffer.from("no_mint"), market.toBuffer()], programId);
  const vault = pda([Buffer.from("vault"), market.toBuffer()], programId);
  const poolYes = pda([Buffer.from("pool_yes"), market.toBuffer()], programId);
  const poolNo = pda([Buffer.from("pool_no"), market.toBuffer()], programId);
  const meta = (m) => pda([Buffer.from("metadata"), METAPLEX.toBuffer(), m.toBuffer()], METAPLEX);
  const endTs = Math.floor(Date.now() / 1000) + DURATION;
  sigs.initializeMarket = await lpProg.methods
    .initializeMarket(marketId, new BN(endTs), "CANOPY S1 SPIKE", INITIAL_PRICE_BPS)
    .accountsPartial({ authority: lp.publicKey, market, collateralMint, yesMint, noMint, vault, poolYes, poolNo,
      yesMetadata: meta(yesMint), noMetadata: meta(noMint) })
    .rpc();
  log("initialize_market", sigs.initializeMarket, "market", market.toBase58(), "end_ts", endTs, "initial_price_bps", INITIAL_PRICE_BPS);

  // 3. deposit_liquidity(amount, budget_usdc). Semantics of budget_usdc not documented → simulate first and log.
  const lpPosition = pda([Buffer.from("lp"), market.toBuffer(), lp.publicKey.toBuffer()], programId);
  const lpYes = await getOrCreateAssociatedTokenAccount(conn, lp, yesMint, lp.publicKey);
  const lpNo = await getOrCreateAssociatedTokenAccount(conn, lp, noMint, lp.publicKey);
  const depAccts = { signer: lp.publicKey, market, collateralMint, yesMint, noMint, vault, poolYes, poolNo,
    userCollateral: lpUsdc.address, userYes: lpYes.address, userNo: lpNo.address, lpPosition };
  const depSim = await simulate(conn, await lpProg.methods.depositLiquidity(U(SEED_USDC), U(SEED_USDC)).accountsPartial(depAccts).preInstructions([CU()]).transaction(),
    lp.publicKey, [lp]);
  log("deposit simulate (amount=budget_usdc=" + SEED_USDC + "):", depSim.err ? "ERR " + JSON.stringify(depSim.err) : "ok", "CU", depSim.unitsConsumed);
  (depSim.logs ?? []).forEach((l) => console.log("   | " + l));
  if (depSim.err) throw new Error("deposit simulation failed — stop");
  sigs.depositLiquidity = await lpProg.methods.depositLiquidity(U(SEED_USDC), U(SEED_USDC)).accountsPartial(depAccts).preInstructions([CU()]).rpc();
  const lpUsdcAfterDep = (await getAccount(conn, lpUsdc.address)).amount;
  log("deposit_liquidity", sigs.depositLiquidity, "LP test-USDC left", fmt(lpUsdcAfterDep));

  // 4. BUY YES = mint_pair(δ) + swap_yes_no(NoToYes, δ). Quote = simulate the exact tx.
  const buyerYes = await getOrCreateAssociatedTokenAccount(conn, lp, yesMint, buyer.publicKey);
  const buyerNo = await getOrCreateAssociatedTokenAccount(conn, lp, noMint, buyer.publicKey);
  const userAccts = { signer: buyer.publicKey, market, collateralMint, yesMint, noMint, vault,
    userCollateral: buyerUsdc.address, userYes: buyerYes.address, userNo: buyerNo.address };
  const swapAccts = { signer: buyer.publicKey, market, yesMint, noMint, poolYes, poolNo, userYes: buyerYes.address, userNo: buyerNo.address };
  const buildBuy = async (minOut) => new Transaction().add(CU())
    .add(await buyerProg.methods.mintPair(U(BUY_USDC)).accountsPartial(userAccts).instruction())
    .add(await buyerProg.methods.swapYesNo({ noToYes: {} }, U(BUY_USDC), minOut).accountsPartial(swapAccts).instruction());
  const yesBefore = (await getAccount(conn, buyerYes.address)).amount;
  const sim = await simulate(conn, await buildBuy(new BN(0)), buyer.publicKey, [buyer], [buyerYes.address, buyerNo.address]);
  if (sim.err) { (sim.logs ?? []).forEach((l) => console.log("   | " + l)); throw new Error("buy simulate failed: " + JSON.stringify(sim.err)); }
  const quotedYes = tokenAmountFromRaw(sim.accounts[0].data[0]) - yesBefore;
  const quotedNoLeft = tokenAmountFromRaw(sim.accounts[1].data[0]);
  log(`buy simulate CU ${sim.unitsConsumed}`);
  log(`QUOTE (simulated): pay ${BUY_USDC} test-USDC → ${fmt(quotedYes)} YES (${fmt(quotedNoLeft)} NO left); premium ${(BUY_USDC / (Number(quotedYes) / 1e6)).toFixed(6)} per $1 payout`);

  const swapOutQuoted = quotedYes - BigInt(BUY_USDC * 1e6); // YES from the swap leg alone
  const minOut = new BN((swapOutQuoted * 99n / 100n).toString()); // 1% tolerance (L_eff decays with time)
  const buyTx = await buildBuy(minOut);
  sigs.buyYes = await sendAndConfirmTransaction(conn, buyTx, [buyer]);
  const gotYes = (await getAccount(conn, buyerYes.address)).amount - yesBefore;
  log(`BUY tx ${sigs.buyYes} → received ${fmt(gotYes)} YES (quote ${fmt(quotedYes)}, diff ${gotYes - quotedYes} base units)`);

  // 5. Wait for expiry on chain time
  for (;;) {
    const t = await conn.getBlockTime(await conn.getSlot());
    if (t && t > endTs + 2) break;
    log(`waiting for expiry… chain time ${t}, end_ts ${endTs} (${endTs - (t ?? 0)}s left)`);
    await sleep(20_000);
  }

  // 6. resolve_market by authority (LP wallet). Script-chosen side — mechanics only.
  sigs.resolveMarket = await lpProg.methods.resolveMarket(RESOLVE_SIDE === "no" ? { no: {} } : { yes: {} })
    .accountsPartial({ signer: lp.publicKey, market }).preInstructions([CU()]).rpc();
  log("resolve_market", RESOLVE_SIDE, sigs.resolveMarket);

  // 7. Buyer claims
  const bBefore = (await getAccount(conn, buyerUsdc.address)).amount;
  sigs.buyerClaimWinnings = await buyerProg.methods.claimWinnings(new BN(0)).accountsPartial(userAccts).preInstructions([CU()]).rpc();
  const bAfter = (await getAccount(conn, buyerUsdc.address)).amount;
  log(`buyer claim_winnings ${sigs.buyerClaimWinnings} → +${fmt(bAfter - bBefore)} test-USDC (paid ${BUY_USDC})`);

  // 8. LP collects residuals, then claims
  try {
    sigs.lpClaimResiduals = await lpProg.methods.claimLpResiduals()
      .accountsPartial({ signer: lp.publicKey, market, yesMint, noMint, poolYes, poolNo, lpPosition, userYes: lpYes.address, userNo: lpNo.address })
      .preInstructions([CU()]).rpc();
    log("LP claim_lp_residuals", sigs.lpClaimResiduals);
  } catch (e) { log("LP claim_lp_residuals failed:", e.message); }
  try {
    sigs.lpClaimWinnings = await lpProg.methods.claimWinnings(new BN(0))
      .accountsPartial({ signer: lp.publicKey, market, collateralMint, yesMint, noMint, vault,
        userYes: lpYes.address, userNo: lpNo.address, userCollateral: lpUsdc.address })
      .preInstructions([CU()]).rpc();
    log("LP claim_winnings", sigs.lpClaimWinnings);
  } catch (e) { log("LP claim_winnings failed:", e.message); }

  const lpEnd = (await getAccount(conn, lpUsdc.address)).amount;
  const vaultEnd = (await getAccount(conn, vault)).amount;
  log(`LP test-USDC: seeded ${SEED_USDC}, holds ${fmt(lpEnd)} at end; vault left ${fmt(vaultEnd)}`);

  console.log("RESULT " + JSON.stringify({ market: market.toBase58(), marketId: marketId.toString(), collateralMint: collateralMint.toBase58(),
    yesMint: yesMint.toBase58(), noMint: noMint.toBase58(), vault: vault.toBase58(), poolYes: poolYes.toBase58(), poolNo: poolNo.toBase58(),
    endTs, resolvedSide: RESOLVE_SIDE, quoteYes: quotedYes.toString(), receivedYes: gotYes.toString(), sigs }, null, 2));
  for (const [k, s] of Object.entries(sigs)) console.log(`  ${k}: ${explorer(s)}`);
}

main().catch((e) => { console.error("FAILED:", e.message ?? e); if (e.logs) console.error(e.logs.join("\n")); process.exit(1); });
