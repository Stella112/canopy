import type { Connection } from "@solana/web3.js";
import { PublicKey } from "@solana/web3.js";
import { CFG, quoteBuyYes, type MarketPdas, type Quote } from "@/lib/canopy";

/**
 * Exposure sizing. Plain arithmetic on the user's own numbers — no pricing model:
 *   exposure value V (USD) = units held × spot, or the amount spent;
 *   loss at the feared price = V × |feared − spot| / spot, only in the direction that hurts.
 * A YES token pays 1 test-USDC, so covering that loss needs `loss` YES tokens.
 */
export function lossAt(exposureUsd: number, spot: number, feared: number, hurtsWhen: "falls" | "rises"): number {
  if (!(exposureUsd > 0 && spot > 0 && feared > 0)) return 0;
  const move = hurtsWhen === "falls" ? spot - feared : feared - spot;
  return move > 0 ? (exposureUsd * move) / spot : 0;
}

/**
 * Cost of a target payout = the pm-AMM's own answer. Each step is a real simulation of the buy transaction
 * (quoteBuyYes); we only search for the pay amount whose simulated YES output reaches the target.
 * The simulation payer is CFG.quoteWallet (public address with test-USDC) so the quote does not depend on the visitor's balance.
 */
export async function quoteForPayout(conn: Connection, p: MarketPdas, targetYesRaw: bigint): Promise<Quote> {
  const owner = new PublicKey(CFG.quoteWallet);
  let pay = targetYesRaw / 2n > 0n ? targetYesRaw / 2n : 1n;
  let q = await quoteBuyYes(conn, owner, p, pay);
  for (let i = 0; i < 5 && q.yesOutRaw > 0n; i++) {
    const err = Number(q.yesOutRaw - targetYesRaw) / Number(targetYesRaw);
    if (Math.abs(err) < 0.002) break;
    pay = (pay * targetYesRaw) / q.yesOutRaw;
    if (pay >= targetYesRaw) { pay = targetYesRaw; q = await quoteBuyYes(conn, owner, p, pay); break; }
    q = await quoteBuyYes(conn, owner, p, pay);
  }
  return q;
}
