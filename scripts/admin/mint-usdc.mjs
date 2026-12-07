// Mint Canopy test-USDC (devnet, no value) to a wallet. Usage: ADMIN_KEYPAIR=... node scripts/admin/mint-usdc.mjs <wallet> <amount>
import { PublicKey } from "@solana/web3.js";
import { getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";
import { CFG, connection, loadKeypair, log } from "../lib/canopy.mjs";

const [to, amount] = process.argv.slice(2);
if (!to || !amount) throw new Error("usage: mint-usdc.mjs <wallet> <amount>");
const conn = connection();
const admin = loadKeypair(process.env.ADMIN_KEYPAIR);
const mint = new PublicKey(CFG.collateralMint);
const ata = await getOrCreateAssociatedTokenAccount(conn, admin, mint, new PublicKey(to), true);
const sig = await mintTo(conn, admin, mint, ata.address, admin, BigInt(Math.round(Number(amount) * 1e6)));
log(`minted ${amount} test-USDC to ${to} (ATA ${ata.address.toBase58()})`, sig);
