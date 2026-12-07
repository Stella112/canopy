// S1 spike — full pm-AMM lifecycle on devnet against the DEPLOYED program.
// create test-USDC mint → initialize_market → deposit_liquidity (seed, LP wallet)
// → quote via simulateTransaction → swap UsdcToYes (buyer wallet) → wait for expiry
// → resolve_market (script-chosen side; this spike tests mechanics, NOT oracle resolution)
// → claim_winnings (buyer) → claim_lp_residuals + claim_winnings (LP).
//
// Run inside WSL2:  RPC_URL=... LP_KEYPAIR=... BUYER_KEYPAIR=... node scripts/spikes/s1_lifecycle.mjs
// IDL: docs/spikes/s1/pm_amm_onchain_idl.json (fetched with `anchor idl fetch` from devnet).
// No secret is ever printed. Keypair files must live outside the repo.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import anchorPkg from "@anchor-lang/core";
import {
  Connection, Keypair, PublicKey, SystemProgram, Transaction, LAMPORTS_PER_SOL,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import {
  createMint, getOrCreateAssociatedTokenAccount, mintTo, getAccount, TOKEN_PROGRAM_ID,
} from "@solana/spl-token";

const anchor = anchorPkg.default ?? anchorPkg;
const { AnchorProvider, Program, BN } = anchor;

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const IDL = JSON.parse(fs.readFileSync(path.join(ROOT, "docs/spikes/s1/pm_amm_onchain_idl.json"), "utf8"));
// Source: app/src/app/create/page.tsx:66-72 in vendor/pm-amm (Metaplex metadata PDA seeds)
const METAPLEX = new PublicKey("metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s");

const RPC_URL = process.env.RPC_URL;
const LP_KP = process.env.LP_KEYPAIR;
const BUYER_KP = process.env.BUYER_KEYPAIR;
const RESOLVE_SIDE = (process.env.RESOLVE_SIDE ?? "yes").toLowerCase(); // yes | no
const DURATION = Number(process.env.DURATION_SECS ?? 330); // program requires end_ts > now + 300
const SEED_USDC = Number(process.env.SEED_USDC ?? 100);
const BUY_USDC = Number(process.env.BUY_USDC ?? 10);
if (!RPC_URL || !LP_KP || !BUYER_KP) throw new Error("Set RPC_URL, LP_KEYPAIR, BUYER_KEYPAIR");

const U = (n) => new BN(Math.round(n * 1e6));
const fmt = (raw) => (Number(raw) / 1e6).toFixed(6);
const explorer = (sig) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
const log = (...a) => console.log(new Date().toISOString(), ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function loadKeypair(p) {
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(p, "utf8"))));
}
function walletFor(kp) {
  return {
    publicKey: kp.publicKey,
    payer: kp,
    signTransaction: async (tx) => { tx.partialSign(kp); return tx; },
    signAllTransactions: async (txs) => { txs.forEach((t) => t.partialSign(kp)); return txs; },
  };
}
function programFor(conn, kp) {
  const provider = new AnchorProvider(conn, walletFor(kp), { commitment: "confirmed" });
  return new Program(IDL, provider);
}
const pda = (seeds, prog) => PublicKey.findProgramAddressSync(seeds, prog)[0];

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

  // 0. Fund buyer with a little SOL for fees + token-account rent (devnet only)
  if ((await conn.getBalance(buyer.publicKey)) < 0.05 * LAMPORTS_PER_SOL) {
    const tx = new Transaction().add(SystemProgram.transfer({
      fromPubkey: lp.publicKey, toPubkey: buyer.publicKey, lamports: 0.1 * LAMPORTS_PER_SOL,
    }));
    sigs.fundBuyer = await sendAndConfirmTransaction(conn, tx, [lp]);
    log("fund buyer 0.1 SOL", sigs.fundBuyer);
  }

  // 1. Test collateral mint (6 decimals), LP is mint authority. Labelled TEST USDC.
  const collateralMint = await createMint(conn, lp, lp.publicKey, null, 6);
  log("test-USDC mint", collateralMint.toBase58());
  const lpUsdc = await getOrCreateAssociatedTokenAccount(conn, lp, collateralMint, lp.publicKey);
  const buyerUsdc = await getOrCreateAssociatedTokenAccount(conn, lp, collateralMint, buyer.publicKey);
  await mintTo(conn, lp, collateralMint, lpUsdc.address, lp, BigInt(SEED_USDC * 1e6));
  await mintTo(conn, lp, collateralMint, buyerUsdc.address, lp, BigInt(BUY_USDC * 2 * 1e6));

  // 2. initialize_market
  const marketId = new BN(Date.now()); // unique per run; market PDA = ["market", id_le]
  const market = pda([Buffer.from("market"), marketId.toArrayLike(Buffer, "le", 8)], programId);
  const yesMint = pda([Buffer.from("yes_mint"), market.toBuffer()], programId);
  const noMint = pda([Buffer.from("no_mint"), market.toBuffer()], programId);
  const vault = pda([Buffer.from("vault"), market.toBuffer()], programId);
  const meta = (m) => pda([Buffer.from("metadata"), METAPLEX.toBuffer(), m.toBuffer()], METAPLEX);
  const endTs = Math.floor(Date.now() / 1000) + DURATION;
  sigs.initializeMarket = await lpProg.methods
    .initializeMarket(marketId, new BN(endTs), "CANOPY S1 SPIKE")
    .accountsPartial({
      authority: lp.publicKey, market, collateralMint, yesMint, noMint, vault,
      yesMetadata: meta(yesMint), noMetadata: meta(noMint),
    })
    .rpc();
  log("initialize_market", sigs.initializeMarket, "market", market.toBase58(), "end_ts", endTs);

  // 3. deposit_liquidity (seed, our own funds)
  const lpPosition = pda([Buffer.from("lp"), market.toBuffer(), lp.publicKey.toBuffer()], programId);
  sigs.depositLiquidity = await lpProg.methods
    .depositLiquidity(U(SEED_USDC))
    .accountsPartial({ signer: lp.publicKey, market, collateralMint, vault, userCollateral: lpUsdc.address, lpPosition })
    .rpc();
  log("deposit_liquidity", SEED_USDC, "USDC", sigs.depositLiquidity);

  // 4. Quote by simulating the exact swap, then execute it
  const buyerYes = await getOrCreateAssociatedTokenAccount(conn, lp, yesMint, buyer.publicKey);
  const buyerNo = await getOrCreateAssociatedTokenAccount(conn, lp, noMint, buyer.publicKey);
  const swapAccts = {
    signer: buyer.publicKey, market, collateralMint, yesMint, noMint, vault,
    userCollateral: buyerUsdc.address, userYes: buyerYes.address, userNo: buyerNo.address,
  };
  const simTx = await buyerProg.methods.swap({ usdcToYes: {} }, U(BUY_USDC), new BN(0))
    .accountsPartial(swapAccts).transaction();
  simTx.feePayer = buyer.publicKey;
  simTx.recentBlockhash = (await conn.getLatestBlockhash()).blockhash;
  const sim = await conn.simulateTransaction(simTx, [buyer], [buyerYes.address]);
  if (sim.value.err) throw new Error("simulate failed: " + JSON.stringify(sim.value.err) + "\n" + sim.value.logs?.join("\n"));
  const simYes = Buffer.from(sim.value.accounts[0].data[0], "base64").readBigUInt64LE(64); // SPL token amount @ offset 64
  const quotedYes = simYes - (await getAccount(conn, buyerYes.address)).amount;
  log(`QUOTE (simulated): ${BUY_USDC} USDC → ${fmt(quotedYes)} YES; avg price ${(BUY_USDC / (Number(quotedYes) / 1e6)).toFixed(6)} USDC per $1 payout`);

  const minOut = new BN((quotedYes * 99n / 100n).toString()); // 1% tolerance: L_eff decays with time between sim and send
  sigs.swapUsdcToYes = await buyerProg.methods.swap({ usdcToYes: {} }, U(BUY_USDC), minOut)
    .accountsPartial(swapAccts).rpc();
  const gotYes = (await getAccount(conn, buyerYes.address)).amount;
  log(`swap UsdcToYes ${sigs.swapUsdcToYes} → received ${fmt(gotYes)} YES (quote ${fmt(quotedYes)}, diff ${gotYes - quotedYes} base units)`);

  // 5. Wait for expiry (use on-chain clock)
  for (;;) {
    const slot = await conn.getSlot();
    const t = await conn.getBlockTime(slot);
    if (t && t > endTs + 2) break;
    log(`waiting for expiry… chain time ${t}, end_ts ${endTs} (${endTs - (t ?? 0)}s left)`);
    await sleep(20_000);
  }

  // 6. resolve_market (authority = LP wallet). Side chosen by script — mechanics test only.
  const side = RESOLVE_SIDE === "no" ? { no: {} } : { yes: {} };
  sigs.resolveMarket = await lpProg.methods.resolveMarket(side)
    .accountsPartial({ signer: lp.publicKey, market }).rpc();
  log("resolve_market", RESOLVE_SIDE, sigs.resolveMarket);

  // 7. Buyer claims
  const buyerUsdcBefore = (await getAccount(conn, buyerUsdc.address)).amount;
  sigs.buyerClaimWinnings = await buyerProg.methods.claimWinnings(new BN(0))
    .accountsPartial({ ...swapAccts }).rpc();
  const buyerUsdcAfter = (await getAccount(conn, buyerUsdc.address)).amount;
  log(`buyer claim_winnings ${sigs.buyerClaimWinnings} → +${fmt(buyerUsdcAfter - buyerUsdcBefore)} USDC`);

  // 8. LP collects residual YES/NO, then claims
  const lpYes = await getOrCreateAssociatedTokenAccount(conn, lp, yesMint, lp.publicKey);
  const lpNo = await getOrCreateAssociatedTokenAccount(conn, lp, noMint, lp.publicKey);
  try {
    sigs.lpClaimResiduals = await lpProg.methods.claimLpResiduals()
      .accountsPartial({ signer: lp.publicKey, market, yesMint, noMint, lpPosition, userYes: lpYes.address, userNo: lpNo.address })
      .rpc();
    log("LP claim_lp_residuals", sigs.lpClaimResiduals);
  } catch (e) { log("LP claim_lp_residuals failed:", e.message); }
  try {
    sigs.lpClaimWinnings = await lpProg.methods.claimWinnings(new BN(0))
      .accountsPartial({ signer: lp.publicKey, market, collateralMint, yesMint, noMint, vault,
        userYes: lpYes.address, userNo: lpNo.address, userCollateral: lpUsdc.address })
      .rpc();
    log("LP claim_winnings", sigs.lpClaimWinnings);
  } catch (e) { log("LP claim_winnings failed:", e.message); }

  const lpUsdcEnd = (await getAccount(conn, lpUsdc.address)).amount;
  const vaultEnd = (await getAccount(conn, vault)).amount;
  log(`LP test-USDC: seeded ${SEED_USDC}, recovered ${fmt(lpUsdcEnd)}; vault left ${fmt(vaultEnd)}`);

  const out = { market: market.toBase58(), marketId: marketId.toString(), collateralMint: collateralMint.toBase58(),
    yesMint: yesMint.toBase58(), noMint: noMint.toBase58(), vault: vault.toBase58(), endTs, resolvedSide: RESOLVE_SIDE,
    quoteYes: quotedYes.toString(), receivedYes: gotYes.toString(), sigs };
  console.log("RESULT " + JSON.stringify(out, null, 2));
  for (const [k, s] of Object.entries(sigs)) console.log(`  ${k}: ${explorer(s)}`);
}

main().catch((e) => { console.error("FAILED:", e.message ?? e); if (e.logs) console.error(e.logs.join("\n")); process.exit(1); });
