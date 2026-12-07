"use client";
import { useCallback, useEffect, useState } from "react";
import { useConnection } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { fetchCoverMarket, fetchCoverMarkets, fetchPythPrice, type CoverMarket, type Feed, type PythPrice } from "@/lib/canopy";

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
