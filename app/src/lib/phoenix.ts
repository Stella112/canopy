// Phoenix read-only client (through /api/phoenix). Types for trader state from @ellipsis-labs/rise 0.13.0
// src/api/traders/traderState.ts + src/primitives/TokenAmount/types.ts (docs/spikes/t3_facts.txt #4).
export interface PhoenixMarket {
  symbol: string; name: string; assetClass: string | null; status: string; marketPubkey: string;
  takerFee: number; makerFee: number; maxLeverage: number | null; fundingIntervalSeconds: number | null;
}
export interface PhoenixStats { mark_price: number; spot_price: number; open_interest: number; timestamp: string }
interface TokenAmount { value: number; decimals: number; ui: string }
interface PositionRow { symbol: string; basePositionLots: string; basePositionUnits?: string; entryPriceUsd?: string }
interface Subaccount {
  subaccountIndex: number; collateral: string; positions: PositionRow[];
  margin?: { positions: Record<string, { liquidationPrice: TokenAmount; positionValue: TokenAmount; initialMargin: TokenAmount }> };
}
export interface TraderStateResponse { authority: string; snapshot: { capabilities?: { state?: string }; subaccounts: Subaccount[] } }

// margin.positions is a Record<string, …>; the SDK type does not name the key, so we look it up by symbol and fall back to
// user entry when absent (liq = null).
/** A Phoenix position flattened for Canopy. Side from the sign of the base position. */
export interface PhoenixPosition { symbol: string; side: "L" | "S"; size: number | null; entry: number | null; liq: number | null; margin: number | null; subaccount: number }

const num = (s?: string | number | null) => (s == null || s === "" || !Number.isFinite(Number(s)) ? null : Number(s));

export function flattenPositions(r: TraderStateResponse): PhoenixPosition[] {
  const out: PhoenixPosition[] = [];
  for (const sa of r.snapshot?.subaccounts ?? []) {
    for (const p of sa.positions ?? []) {
      const lots = num(p.basePositionLots);
      if (!lots) continue;
      const m = sa.margin?.positions?.[p.symbol];
      const units = num(p.basePositionUnits);
      out.push({
        symbol: p.symbol, side: lots > 0 ? "L" : "S", size: units == null ? null : Math.abs(units),
        entry: num(p.entryPriceUsd), liq: num(m?.liquidationPrice.ui), margin: num(m?.initialMargin.ui), subaccount: sa.subaccountIndex,
      });
    }
  }
  return out;
}

async function get<T>(qs: string): Promise<T> {
  const r = await fetch(`/api/phoenix?${qs}`);
  const j = await r.json();
  if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
  return j as T;
}
export const fetchPhoenixMarkets = (symbols: string[]) => get<{ markets: PhoenixMarket[]; fetchedAt: string }>(`q=markets&symbols=${symbols.join(",")}`);
export const fetchPhoenixStats = (symbol: string) => get<{ symbol: string; last: PhoenixStats | null }>(`q=stats&symbol=${symbol}`);
export const fetchTraderState = (authority: string) => get<TraderStateResponse>(`q=trader&authority=${authority}`);

/** Phoenix market page: https://www.phoenix.trade/<SYMBOL> (t3_facts #3). Only for symbols returned by the markets API. */
export const phoenixMarketUrl = (symbol: string) => `https://www.phoenix.trade/${encodeURIComponent(symbol)}`;

/** Canopy feed key → Phoenix perp symbol (both verified lists: feeds.json, s3_markets.json). */
export const PHOENIX_FOR_FEED: Record<string, string> = { SOL: "SOL", BTC: "BTC", XAU: "GOLD", EURUSD: "EURUSD" };
export const LOCK_SYMBOLS = ["SOL", "BTC", "WTIOIL", "GOLD", "EURUSD"];
