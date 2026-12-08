"use client";
import { useEffect, useState } from "react";
import { useConnection } from "@solana/wallet-adapter-react";
import { fetchPoolProgramAccounts, type Member, type Pool } from "@/lib/pool";

export function usePools(refreshMs = 30000) {
  const { connection } = useConnection();
  const [data, setData] = useState<{ pools: Pool[]; members: Member[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    const load = () => fetchPoolProgramAccounts(connection)
      .then((d) => { if (live) { setData(d); setError(null); } })
      .catch((e) => { if (live) setError(e instanceof Error ? e.message : String(e)); });
    load(); const t = setInterval(load, refreshMs);
    return () => { live = false; clearInterval(t); };
  }, [connection, refreshMs]);
  return { ...data, error };
}
