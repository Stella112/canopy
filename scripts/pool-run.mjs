// T2 acceptance run (devnet): two wallets join one pool, approve a cover purchase by share-weighted vote,
// the purchase executes via CPI, the market settles from Pyth, the pool claims, and each wallet withdraws
// its pro-rata share. Negative tests: withdraw during proposal, double vote, execute below threshold.
// Usage (VPS): ADMIN_KEYPAIR=... MEMBER_A=... MEMBER_B=... KEEPER_KEYPAIR=... node scripts/pool-run.mjs [--duration 330] [--auto-claim]
import { PublicKey, Transaction, LAMPORTS_PER_SOL, SystemProgram, TransactionMessage, VersionedTransaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { getOrCreateAssociatedTokenAccount, mintTo, createAssociatedTokenAccountIdempotentInstruction, getAccount, AccountLayout } from "@solana/spl-token";
import {
  CFG, connection, loadKeypair, log, sleep, fmt6, CU, pdasFromMarket, userAtas, ixMintPair, ixSwapNoToYes, send, fetchCoverMarkets, coverMarketPda,
  ixCreatePool, ixJoin, ixDeposit, ixWithdraw, ixPropose, ixVote, ixExecute, ixPoolClaim, vaultAuthPda, memberPda, decodePool, decodeMember,
} from "./lib/canopy.mjs";
import { createMarket } from "./admin/create-market.mjs";
import { tick } from "../keeper/resolver.mjs";

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const conn = connection();
const admin = loadKeypair(process.env.ADMIN_KEYPAIR);
const A = loadKeypair(process.env.MEMBER_A);
const B = loadKeypair(process.env.MEMBER_B);
const mint = new PublicKey(CFG.collateralMint);
const sigs = {};
const U = (n) => BigInt(Math.round(n * 1e6));
const poolState = async (pool) => decodePool((await conn.getAccountInfo(pool)).data);
const member = async (pool, w) => decodeMember((await conn.getAccountInfo(memberPda(pool, w))).data);

// 0. fund members: devnet SOL for fees + test-USDC
for (const [kp, usdc] of [[A, 60], [B, 40]]) {
  if ((await conn.getBalance(kp.publicKey)) < 0.03 * LAMPORTS_PER_SOL) {
    await sendAndConfirmTransaction(conn, new Transaction().add(SystemProgram.transfer({ fromPubkey: admin.publicKey, toPubkey: kp.publicKey, lamports: 0.05 * LAMPORTS_PER_SOL })), [admin]);
  }
  const ata = await getOrCreateAssociatedTokenAccount(conn, admin, mint, kp.publicKey);
  await mintTo(conn, admin, mint, ata.address, admin, U(usdc));
}
log("member A", A.publicKey.toBase58(), "member B", B.publicKey.toBase58());

// 1. short near-spot market to buy cover on
const mk = await createMarket({ feed: arg("feed", "SOL"), cmp: "BELOW", strikeBps: 0, duration: Number(arg("duration", 330)), seed: 200, window: 300, maxConfBps: 50 });
const p = pdasFromMarket(new PublicKey(mk.market));

// 2. A creates the pool (threshold 60%: A's 60% alone must NOT pass; B's vote is required)
const poolId = BigInt(Date.now());
const cp = ixCreatePool(A.publicKey, poolId, "Lagos Transport Co-op", 6000, mint);
const auth = cp.auth;
const vaultAtas = userAtas(auth, mint, p);
sigs.createPool = await send(conn, [A], [
  createAssociatedTokenAccountIdempotentInstruction(A.publicKey, cp.vaultUsdc, auth, mint),
  cp.ix,
], "create_pool (threshold 60%)");
log("pool", cp.pool.toBase58(), "vault_auth", auth.toBase58());

// 3. both join + deposit
sigs.joinDepositA = await send(conn, [A], [ixJoin(A.publicKey, cp.pool), ixDeposit(A.publicKey, cp.pool, mint, U(60))], "A join + deposit 60");
sigs.joinDepositB = await send(conn, [B], [ixJoin(B.publicKey, cp.pool), ixDeposit(B.publicKey, cp.pool, mint, U(40))], "B join + deposit 40");

// 4. quote the vault's buy: simulate the exact pm-AMM ixs as vault_auth (sigVerify off), read vault YES after
const BUY = U(50);
const quoteIxs = [CU(),
  createAssociatedTokenAccountIdempotentInstruction(A.publicKey, vaultAtas.yes, auth, p.yesMint),
  createAssociatedTokenAccountIdempotentInstruction(A.publicKey, vaultAtas.no, auth, p.noMint),
  ixMintPair(auth, mint, p, vaultAtas, BUY), ixSwapNoToYes(auth, p, vaultAtas, BUY, 0)];
const vtx = new VersionedTransaction(new TransactionMessage({ payerKey: A.publicKey, recentBlockhash: (await conn.getLatestBlockhash()).blockhash, instructions: quoteIxs }).compileToV0Message());
const sim = await conn.simulateTransaction(vtx, { sigVerify: false, replaceRecentBlockhash: true, accounts: { encoding: "base64", addresses: [vaultAtas.yes.toBase58()] } });
if (sim.value.err) throw new Error("vault quote failed: " + JSON.stringify(sim.value.err) + "\n" + (sim.value.logs ?? []).join("\n"));
const quotedYes = AccountLayout.decode(Buffer.from(sim.value.accounts[0].data[0], "base64")).amount;
const minOut = ((quotedYes - BUY) * 97n) / 100n;
log(`QUOTE for vault: 50 test-USDC → ${fmt6(quotedYes)} YES; min_out (swap leg, 3% tol) ${fmt6(minOut)}`);

// 5. A proposes (auto-votes with 60%)
sigs.propose = await send(conn, [A], [ixPropose(A.publicKey, cp.pool, p.market, BUY, minOut)], "A propose buy 50");
// negative tests
sigs.negWithdraw = await send(conn, [B], [ixWithdraw(B.publicKey, cp.pool, mint, U(10))], "NEG: B withdraw during proposal", { expectFail: true });
sigs.negDoubleVote = await send(conn, [A], [ixVote(A.publicKey, cp.pool)], "NEG: A double vote", { expectFail: true });
// vault outcome token accounts must exist before execute
await send(conn, [A], [createAssociatedTokenAccountIdempotentInstruction(A.publicKey, vaultAtas.yes, auth, p.yesMint),
  createAssociatedTokenAccountIdempotentInstruction(A.publicKey, vaultAtas.no, auth, p.noMint)], "create vault YES/NO token accounts", { quiet: true });
sigs.negExecute = await send(conn, [B], [ixExecute(cp.pool, mint, p)], "NEG: execute at 60% (needs >60%)", { expectFail: true });

// 6. B approves → 100% → execute (permissionless; B triggers it)
sigs.voteB = await send(conn, [B], [ixVote(B.publicKey, cp.pool)], "B vote YES");
sigs.execute = await send(conn, [B], [ixExecute(cp.pool, mint, p)], "execute (CPI mint_pair + swap, vault_auth signer)");
const vaultYes = (await getAccount(conn, vaultAtas.yes)).amount;
log(`vault now holds ${fmt6(vaultYes)} YES (quote ${fmt6(quotedYes)}); pool state ${(await poolState(cp.pool)).stateName}`);

// 7. settle from Pyth via keeper, then pool claims (permissionless)
for (;;) {
  await tick();
  const m = (await fetchCoverMarkets(conn)).find((x) => x.address.equals(coverMarketPda(p.market)));
  if (m.statusName !== "OPEN") { log(`market ${m.statusName}: ${m.yesWon ? "YES" : "NO"} won (Pyth ${m.resolvedPrice} vs strike ${m.strike})`); sigs.yesWon = m.yesWon; break; }
  log(`waiting… expiry ${mk.endTs}, now ${Math.floor(Date.now() / 1000)}`);
  await sleep(15_000);
}
if (process.argv.includes("--auto-claim")) {
  // No member acts: the keeper's own loop (tick → claimPools) must claim the payout into the vault.
  for (let ps = await poolState(cp.pool); ps.stateName === "HOLDING"; ps = await poolState(cp.pool)) {
    log("pool still HOLDING — waiting for the keeper to claim"); await tick(); await sleep(10_000);
  }
  log("pool claimed by the KEEPER (no member signed)");
} else {
  sigs.claim = await send(conn, [A], [ixPoolClaim(cp.pool, mint, p)], "pool claim (CPI claim_winnings → vault)");
}
const ps = await poolState(cp.pool);
log(`pool after claim: ${ps.stateName}, ${fmt6(ps.usdc)} test-USDC, ${fmt6(ps.totalShares)} shares`);

// 8. each member withdraws all shares; check pro-rata
const out = {};
for (const [name, kp] of [["A", A], ["B", B]]) {
  const mm = await member(cp.pool, kp.publicKey);
  const before = (await getAccount(conn, userAtas(kp.publicKey, mint, p).collateral)).amount;
  sigs[`withdraw${name}`] = await send(conn, [kp], [ixWithdraw(kp.publicKey, cp.pool, mint, mm.shares)], `${name} withdraw all ${fmt6(mm.shares)} shares`);
  const after = (await getAccount(conn, userAtas(kp.publicKey, mint, p).collateral)).amount;
  out[name] = after - before;
  log(`${name} received ${fmt6(out[name])} test-USDC`);
}
const total = out.A + out.B;
log(`pro-rata check: A ${fmt6(out.A)} (${(Number(out.A) / Number(total) * 100).toFixed(4)}%), B ${fmt6(out.B)} (${(Number(out.B) / Number(total) * 100).toFixed(4)}%), expected 60% / 40%`);
const end = await poolState(cp.pool);
console.log("POOLRUN " + JSON.stringify({ pool: cp.pool.toBase58(), market: mk.market, quotedYes: quotedYes.toString(), vaultYes: vaultYes.toString(),
  withdrawA: out.A.toString(), withdrawB: out.B.toString(), poolEnd: { usdc: end.usdc.toString(), shares: end.totalShares.toString(), state: end.stateName }, sigs }, null, 2));
