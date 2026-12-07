// One-time devnet setup: canopy_cover config (admin = ADMIN_KEYPAIR), test-USDC mint, fund cover_authority PDA.
// Usage (on the VPS): ADMIN_KEYPAIR=/root/canopy-deploy/deployer.json node scripts/admin/init.mjs
import { LAMPORTS_PER_SOL, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { createMint } from "@solana/spl-token";
import { CFG, connection, loadKeypair, log, coverConfig, coverAuthority, ixInitializeConfig, send, saveConfig } from "../lib/canopy.mjs";

const conn = connection();
const admin = loadKeypair(process.env.ADMIN_KEYPAIR);
log("admin", admin.publicKey.toBase58(), "SOL", (await conn.getBalance(admin.publicKey)) / LAMPORTS_PER_SOL);

if (!(await conn.getAccountInfo(coverConfig()))) await send(conn, [admin], [ixInitializeConfig(admin.publicKey)], "initialize_config");
else log("config exists", coverConfig().toBase58());

if (!CFG.collateralMint) {
  const mint = await createMint(conn, admin, admin.publicKey, null, 6);
  saveConfig({ collateralMint: mint.toBase58(), collateralLabel: "Canopy test-USDC (devnet, no value)" });
  log("test-USDC mint created", mint.toBase58(), "(mint authority = admin)");
} else log("test-USDC mint", CFG.collateralMint);

const auth = coverAuthority();
const want = Number(process.env.FUND_AUTHORITY_SOL ?? 0.5) * LAMPORTS_PER_SOL;
const have = await conn.getBalance(auth);
if (have < want) {
  const s = await sendAndConfirmTransaction(conn, new Transaction().add(SystemProgram.transfer({ fromPubkey: admin.publicKey, toPubkey: auth, lamports: want - have })), [admin]);
  log(`funded cover_authority ${auth.toBase58()} to ${want / LAMPORTS_PER_SOL} SOL`, s);
} else log("cover_authority", auth.toBase58(), "SOL", have / LAMPORTS_PER_SOL);
