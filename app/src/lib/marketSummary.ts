// Server-side reads for link previews and share cards. Every figure comes from devnet state or an AMM simulation.
import { Connection, PublicKey } from "@solana/web3.js";
import { CFG, RPC_URL, comparatorWord, fetchCoverMarket, fmtPrice, pdasFromMarket, quoteBuyYes, tokenBalance, userAtas, type CoverMarket } from "./canopy";

export const question = (m: CoverMarket) => `${m.feed?.label ?? "Price"} ${comparatorWord(m.comparator)} ${fmtPrice(m.strike, m.expo)} at expiry?`;

export function outcome(m: CoverMarket, nowSec = Math.floor(Date.now() / 1000)) {
  if (m.status === "RESOLVED") return `Settled from Pyth: ${m.yesWon ? "YES" : "NO"} won at ${fmtPrice(m.resolvedPrice, m.expo)}`;
  if (m.status === "ADMIN_RESOLVED") return `Escalated and admin-resolved: ${m.yesWon ? "YES" : "NO"}`;
  if (m.status === "UNRESOLVED") return "No valid Pyth price in window: escalated";
  if (m.expiry <= nowSec) return "Expired: awaiting Pyth settlement";
  return `Expires ${new Date(m.expiry * 1000).toUTCString().replace(":00 GMT", " UTC")}`;
}

export async function loadMarket(address: string): Promise<CoverMarket | null> {
  try { return await fetchCoverMarket(new Connection(RPC_URL, "confirmed"), new PublicKey(address)); } catch { return null; }
}

/** YES price per $1 payout, from simulating a 10 test-USDC buy on the pm-AMM. Null if the quote fails. */
export async function yesPrice(m: CoverMarket): Promise<number | null> {
  if (m.status !== "OPEN" || m.expiry <= Date.now() / 1000) return null;
  try {
    const q = await quoteBuyYes(new Connection(RPC_URL, "confirmed"), new PublicKey(CFG.quoteWallet), pdasFromMarket(m.pmMarket), 10_000_000n);
    return q.pricePerDollar;
  } catch { return null; }
}

export async function position(m: CoverMarket, wallet: string): Promise<{ yes: bigint; no: bigint } | null> {
  try {
    const conn = new Connection(RPC_URL, "confirmed");
    const a = userAtas(new PublicKey(wallet), pdasFromMarket(m.pmMarket));
    const [yes, no] = await Promise.all([tokenBalance(conn, a.yes), tokenBalance(conn, a.no)]);
    return { yes, no };
  } catch { return null; }
}
