import { fmtUsdc, type CoverMarket } from "./canopy";

export interface CardData { kicker: string; headline: string; lines: string[]; empty: boolean }

/** Text for a position/result card. Only on-chain balances and market state; premium is not shown (not stored on-chain). */
export function cardData(m: CoverMarket, pos: { yes: bigint; no: bigint } | null, wallet: string, nowSec = Math.floor(Date.now() / 1000)): CardData {
  const who = `${wallet.slice(0, 4)}…${wallet.slice(-4)}`;
  const settled = m.status === "RESOLVED" || m.status === "ADMIN_RESOLVED";
  if (!pos || (pos.yes === 0n && pos.no === 0n)) {
    return { kicker: "Canopy · shared market", headline: "No open position for this wallet", lines: [`Wallet ${who} holds no YES or NO in this market right now (claimed positions read as zero).`], empty: true };
  }
  const side = pos.yes >= pos.no ? "YES" : "NO";
  const amt = side === "YES" ? pos.yes : pos.no;
  if (settled) {
    const won = (side === "YES") === m.yesWon;
    return {
      kicker: "Canopy · my result",
      headline: won ? `${side} won: ${fmtUsdc(amt)} test-USDC payout` : `${side} lost this time`,
      lines: [`Wallet ${who} · ${fmtUsdc(amt)} ${side} tokens`, m.status === "RESOLVED" ? "Settled on-chain from a Pyth price" : "Escalated, admin-resolved"],
      empty: false,
    };
  }
  return {
    kicker: side === "YES" ? "Canopy · my cover" : "Canopy · my prediction",
    headline: side === "YES" ? `Pays ${fmtUsdc(amt)} test-USDC if YES` : `Holding ${fmtUsdc(amt)} NO`,
    lines: [`Wallet ${who} · ${fmtUsdc(amt)} ${side} tokens, each pays $1 if ${side} wins`, m.expiry > nowSec ? "Open market · settles from Pyth at expiry" : "Expired · awaiting Pyth settlement"],
    empty: false,
  };
}
