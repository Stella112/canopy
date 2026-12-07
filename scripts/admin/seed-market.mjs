// Seed an existing pm-AMM market with Canopy liquidity (deployed Sprint-20 deposit_liquidity takes amount + budget;
// at an opening price away from 50% the deposit amount must cover max(x*, y*), so amount may need to exceed budget).
// Usage: ADMIN_KEYPAIR=... node scripts/admin/seed-market.mjs <pmMarket> <budgetUsdc> [amountUsdc]
import fs from "node:fs";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import { createAssociatedTokenAccountIdempotentInstruction, getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";
import { CFG, ixDepositLiquidity, pdasFromMarket, send, userAtas } from "./../lib/canopy.mjs";
const [market, budgetArg, amountArg] = process.argv.slice(2);
const budget = Number(budgetArg), amount = Number(amountArg ?? budgetArg);
const conn = new Connection(process.env.RPC_URL || "https://api.devnet.solana.com", "confirmed");
const admin = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(process.env.ADMIN_KEYPAIR, "utf8"))));
const mint = new PublicKey(CFG.collateralMint);
const pdas = pdasFromMarket(new PublicKey(market));
const atas = userAtas(admin.publicKey, mint, pdas);
const adminUsdc = await getOrCreateAssociatedTokenAccount(conn, admin, mint, admin.publicKey);
await mintTo(conn, admin, mint, adminUsdc.address, admin, BigInt(amount * 1e6));
const sig = await send(conn, [admin], [
  createAssociatedTokenAccountIdempotentInstruction(admin.publicKey, atas.yes, admin.publicKey, pdas.yesMint),
  createAssociatedTokenAccountIdempotentInstruction(admin.publicKey, atas.no, admin.publicKey, pdas.noMint),
  ixDepositLiquidity(admin.publicKey, mint, pdas, atas, amount * 1e6, budget * 1e6),
], `deposit_liquidity amount ${amount} budget ${budget} test-USDC (Canopy seed liquidity)`);
console.log("SEEDED " + JSON.stringify({ market, amount, budget, sig }));
