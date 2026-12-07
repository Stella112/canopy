import { headers } from "next/headers";
import { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { createAssociatedTokenAccountIdempotentInstruction, createTransferCheckedInstruction, getAssociatedTokenAddressSync, AccountLayout } from "@solana/spl-token";
import devnet from "@/config/devnet.json";

/**
 * Devnet test-USDC faucet. Tops a wallet up to TOP_UP test-USDC (no value) by TRANSFER from a dedicated faucet wallet.
 * The faucet key (FAUCET_KEYPAIR, server env only) is NOT the mint authority and NOT the program upgrade authority;
 * it holds only test-USDC and a little devnet SOL for fees.
 */
export const runtime = "nodejs";
const TOP_UP = 100_000_000n; // 100 test-USDC (6 decimals)
const SOL_TOP_UP = 0.05 * LAMPORTS_PER_SOL; // devnet SOL for fees + rent (only when the caller asks, e.g. the demo wallet)
const PER_IP_PER_HOUR = 5;
const hits = new Map<string, number[]>(); // best effort, per server instance

function faucetKey(): Keypair | null {
  const raw = process.env.FAUCET_KEYPAIR;
  if (!raw) return null;
  try { return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw))); } catch { return null; }
}

async function balance(conn: Connection, ata: PublicKey): Promise<bigint> {
  const info = await conn.getAccountInfo(ata);
  return info ? AccountLayout.decode(info.data).amount : 0n;
}

export async function POST(req: Request) {
  const kp = faucetKey();
  if (!kp) return Response.json({ error: "Faucet is not configured on this server." }, { status: 503 });
  let wallet: PublicKey;
  let wantSol = false;
  try { const b = (await req.json()) as { wallet?: string; sol?: boolean }; wantSol = b.sol === true; wallet = new PublicKey(b.wallet ?? ""); }
  catch { return Response.json({ error: "Send a valid Solana wallet address." }, { status: 400 }); }

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= PER_IP_PER_HOUR) return Response.json({ error: "Too many requests from your network. Try again in an hour." }, { status: 429 });

  const conn = new Connection(process.env.FAUCET_RPC_URL || "https://api.devnet.solana.com", "confirmed");
  const mint = new PublicKey(devnet.collateralMint);
  const to = getAssociatedTokenAddressSync(mint, wallet, true);
  try {
    const have = await balance(conn, to);
    const lamports = wantSol ? await conn.getBalance(wallet) : SOL_TOP_UP;
    const solNeeded = wantSol && lamports < SOL_TOP_UP / 2 ? SOL_TOP_UP - lamports : 0;
    if (have >= TOP_UP && solNeeded === 0) return Response.json({ error: `You already have ${Number(have) / 1e6} test-USDC. The faucet tops wallets up to 100.` }, { status: 409 });
    const amount = have >= TOP_UP ? 0n : TOP_UP - have;
    const from = getAssociatedTokenAddressSync(mint, kp.publicKey);
    const tx = new Transaction();
    if (solNeeded > 0) tx.add(SystemProgram.transfer({ fromPubkey: kp.publicKey, toPubkey: wallet, lamports: solNeeded }));
    if (amount > 0n) tx.add(
      createAssociatedTokenAccountIdempotentInstruction(kp.publicKey, to, wallet, mint),
      createTransferCheckedInstruction(from, mint, to, kp.publicKey, amount, 6),
    );
    const sig = await sendAndConfirmTransaction(conn, tx, [kp], { commitment: "confirmed" });
    hits.set(ip, [...recent, now]);
    return Response.json({ sig, amount: Number(amount) / 1e6, sol: solNeeded / LAMPORTS_PER_SOL });
  } catch (e) {
    return Response.json({ error: `Faucet transfer failed: ${e instanceof Error ? e.message : String(e)}` }, { status: 502 });
  }
}
