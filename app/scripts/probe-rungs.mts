// Probe: largest buy each pm-AMM market accepts (simulation from the quote wallet).
import { Connection, PublicKey } from "@solana/web3.js";
import { CFG, pdasFromMarket, quoteBuyYes } from "../src/lib/canopy";
const conn = new Connection(process.env.RPC || "https://api.devnet.solana.com", "confirmed");
const qw = new PublicKey(CFG.quoteWallet);
for (const m of process.argv.slice(2)) {
  const row: string[] = [m.slice(0, 8)];
  for (const usd of [1, 3, 5, 10, 20]) {
    try { const q = await quoteBuyYes(conn, qw, pdasFromMarket(new PublicKey(m)), BigInt(usd * 1e6)); row.push(`${usd}→${(Number(q.yesOutRaw) / 1e6).toFixed(2)}`); }
    catch (e) { row.push(`${usd}→FAIL(${String((e as Error).message).match(/Error Code: (\w+)/)?.[1] ?? "?"})`); }
  }
  console.log(row.join("  "));
}
