"use client";
import { useCallback, useEffect, useState } from "react";
import { useConnection } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { CFG, fetchCoverMarket, fetchCoverMarkets, fetchPythPrice, pdasFromMarket, quoteBuy, type CoverMarket, type Feed, type PythPrice } from "@/lib/canopy";

export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => { const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), intervalMs); return () => clearInterval(t); }, [intervalMs]);
  return now;
}

export function useCoverMarkets(refreshMs = 15000) {
  const { connection } = useConnection();
  const [markets, setMarkets] = useState<CoverMarket[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try { setMarkets(await fetchCoverMarkets(connection)); setError(null); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }, [connection]);
  useEffect(() => { load(); const t = setInterval(load, refreshMs); return () => clearInterval(t); }, [load, refreshMs]);
  return { markets, error, reload: load };
}

export function useCoverMarket(address: string, refreshMs = 5000) {
  const { connection } = useConnection();
  const [market, setMarket] = useState<CoverMarket | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try { setMarket(await fetchCoverMarket(connection, new PublicKey(address))); setError(null); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }, [connection, address]);
  useEffect(() => { load(); const t = setInterval(load, refreshMs); return () => clearInterval(t); }, [load, refreshMs]);
  return { market, error, reload: load };
}

/** Pyth price with a visible error state (T4): price stays at the last good value; error is set while reads fail. */
export function usePythPriceStatus(feed: Feed | undefined, refreshMs = 5000) {
  const { connection } = useConnection();
  const [price, setPrice] = useState<PythPrice | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!feed) return;
    let live = true;
    const load = async () => {
      try {
        const p = await fetchPythPrice(connection, feed);
        if (!live) return;
        if (p) { setPrice(p); setError(null); } else setError("no price account");
      } catch (e) { if (live) setError(e instanceof Error ? e.message : String(e)); }
    };
    load(); const t = setInterval(load, refreshMs);
    return () => { live = false; clearInterval(t); };
  }, [connection, feed, refreshMs]);
  return { price, error };
}

export function usePythPrice(feed: Feed | undefined, refreshMs = 5000) {
  return usePythPriceStatus(feed, refreshMs).price;
}

export function countdown(secs: number) {
  if (secs <= 0) return "expired";
  const d = Math.floor(secs / 86400), h = Math.floor((secs % 86400) / 3600), m = Math.floor((secs % 3600) / 60), s = secs % 60;
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m ${s.toString().padStart(2, "0")}s`;
}

/** YES and NO price per $1 of payout, each from simulating a 1 test-USDC buy on the live pm-AMM (quote wallet as payer).
 *  Includes the slippage of a $1 buy, so YES + NO can sum to slightly over $1. Null for closed markets or failed quotes. */
/** Live YES/NO prices for one market plus whether the last quote failed (so the UI can say "unavailable" instead of spinning). */
export function useSidePriceState(m: CoverMarket | null | undefined, refreshMs = 30000) {
  const { connection } = useConnection();
  const [prices, setPrices] = useState<{ yes: number; no: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const key = m?.pmMarket.toBase58();
  const open = !!m && m.status === "OPEN" && m.expiry > Date.now() / 1000;
  useEffect(() => {
    if (!m || !open) { setPrices(null); setFailed(false); return; }
    let live = true;
    const load = async () => {
      try {
        const qw = new PublicKey(CFG.quoteWallet);
        const p = pdasFromMarket(m.pmMarket);
        const [y, n] = await Promise.all([quoteBuy(connection, qw, p, "YES", 1_000_000n), quoteBuy(connection, qw, p, "NO", 1_000_000n)]);
        if (live) { setPrices({ yes: y.pricePerDollar, no: n.pricePerDollar }); setFailed(false); }
      } catch { if (live) { setPrices(null); setFailed(true); } }
    };
    load(); const t = setInterval(load, refreshMs);
    return () => { live = false; clearInterval(t); };
  }, [connection, key, open, refreshMs]); // eslint-disable-line react-hooks/exhaustive-deps
  return { prices, failed };
}

export function useSidePrices(m: CoverMarket | null | undefined, refreshMs = 30000) {
  return useSidePriceState(m, refreshMs).prices;
}

export const cents = (p: number) => `${Math.round(p * 100)}¢`;

/** canopy_economy markets (official statistics). */
export function useEconMarkets(refreshMs = 20000) {
  const { connection } = useConnection();
  const [markets, setMarkets] = useState<import("@/lib/economy").EconMarket[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try { const { fetchEconMarkets } = await import("@/lib/economy"); setMarkets(await fetchEconMarkets(connection)); setError(null); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }, [connection]);
  useEffect(() => { load(); const t = setInterval(load, refreshMs); return () => clearInterval(t); }, [load, refreshMs]);
  return { markets, error, reload: load };
}
