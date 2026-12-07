"use client";
import { useEffect, useState } from "react";
import { fetchPhoenixMarkets, fetchPhoenixStats, type PhoenixMarket, type PhoenixStats } from "@/lib/phoenix";

export function usePhoenixMarkets(symbols: string[]) {
  const [markets, setMarkets] = useState<PhoenixMarket[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const key = symbols.join(",");
  useEffect(() => { fetchPhoenixMarkets(key.split(",")).then((r) => setMarkets(r.markets)).catch((e) => setError(e.message)); }, [key]);
  return { markets, error };
}

export function usePhoenixStats(symbol: string | null, refreshMs = 15000) {
  const [stats, setStats] = useState<PhoenixStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!symbol) return;
    let live = true; setStats(null);
    const load = () => fetchPhoenixStats(symbol).then((r) => { if (live) { setStats(r.last); setError(null); } }).catch((e) => live && setError(e.message));
    load(); const t = setInterval(load, refreshMs);
    return () => { live = false; clearInterval(t); };
  }, [symbol, refreshMs]);
  return { stats, error };
}
