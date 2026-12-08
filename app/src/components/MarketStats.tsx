"use client";
import { useEffect, useState } from "react";
import { useConnection } from "@solana/wallet-adapter-react";
import { explorerTx, fmtUsdc, pdasFromMarket, tokenBalance, type CoverMarket } from "@/lib/canopy";

type Sig = { signature: string; blockTime?: number | null; err: unknown };

const ago = (t?: number | null) => {
  if (!t) return "";
  const s = Math.max(0, Math.floor(Date.now() / 1000) - t);
  return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.floor(s / 60)}m ago` : s < 86400 ? `${Math.floor(s / 3600)}h ago` : `${Math.floor(s / 86400)}d ago`;
};

/** Real on-chain stats: collateral held by the pm-AMM vault and the market account's recent transactions. */
export function MarketStats({ m }: { m: CoverMarket }) {
  const { connection } = useConnection();
  const [vault, setVault] = useState<bigint | null>(null);
  const [sigs, setSigs] = useState<Sig[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const key = m.pmMarket.toBase58();
  useEffect(() => {
    const p = pdasFromMarket(m.pmMarket);
    tokenBalance(connection, p.vault).then(setVault).catch(() => setVault(null));
    connection.getSignaturesForAddress(m.pmMarket, { limit: 100 }, "confirmed")
      .then((s) => setSigs(s.filter((x) => !x.err)))
      .catch((e) => setErr(e instanceof Error ? e.message : String(e)));
  }, [connection, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="rounded-lg bg-white p-4 text-sm ring-1 ring-stone-200">
      <h2 className="font-semibold">On-chain activity</h2>
      <div className="mt-2 grid grid-cols-2 gap-3">
        <div><p className="text-stone-500">Collateral in market vault</p><p className="text-lg font-semibold tabular-nums">{vault === null ? "…" : `${fmtUsdc(vault)}`} <span className="text-xs font-normal text-stone-500">test-USDC</span></p></div>
        <div><p className="text-stone-500">Transactions</p><p className="text-lg font-semibold tabular-nums">{sigs ? (sigs.length >= 100 ? "100+" : sigs.length) : "…"}</p></div>
      </div>
      {err && <p className="mt-2 text-xs text-red-700">Could not load history: {err}</p>}
      {sigs && sigs.length > 0 && (
        <ul className="mt-3 divide-y divide-stone-100 border-t border-stone-100">
          {sigs.slice(0, 6).map((s) => (
            <li key={s.signature} className="flex items-center justify-between py-1.5">
              <a className="font-mono text-xs text-canopy-700 underline" href={explorerTx(s.signature)} target="_blank" rel="noreferrer">{s.signature.slice(0, 10)}…</a>
              <span className="text-xs text-stone-500">{ago(s.blockTime)}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-stone-500">Every buy, seed and claim touching this pm-AMM market, newest first. Open one in the explorer to see what it did.</p>
    </div>
  );
}
