"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { Badge } from "@/components/Badge";
import { statusKind } from "@/components/MarketCard";
import { useCoverMarkets, useNow } from "@/components/useCanopy";
import { comparatorWord, fmtPrice, fmtUsdc, pdasFromMarket, tokenBalance, userAtas, type CoverMarket } from "@/lib/canopy";

type Row = { m: CoverMarket; yes: bigint; no: bigint };

export default function PortfolioPage() {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const { markets, error } = useCoverMarkets(20000);
  const [rows, setRows] = useState<Row[] | null>(null);
  const now = useNow();
  useEffect(() => {
    if (!publicKey || !markets) return;
    Promise.all(markets.map(async (m) => {
      const a = userAtas(publicKey, pdasFromMarket(m.pmMarket));
      const [yes, no] = await Promise.all([tokenBalance(connection, a.yes), tokenBalance(connection, a.no)]);
      return { m, yes, no };
    })).then((r) => setRows(r.filter((x) => x.yes > 0n || x.no > 0n)));
  }, [connection, publicKey, markets]);

  if (!publicKey) return <p className="rounded-lg bg-stone-100 p-6 text-center text-stone-600">Connect a wallet (Devnet) to see your cover.</p>;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Your cover</h1>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {!rows && <p className="text-stone-500">Loading your positions…</p>}
      {rows?.length === 0 && <p className="rounded-lg border border-dashed border-stone-300 p-6 text-center text-stone-500">No cover yet. <Link href="/protect" className="underline">Protect a position</Link>.</p>}
      <div className="space-y-3">
        {rows?.map(({ m, yes, no }) => {
          const kind = statusKind(m, now);
          const settled = m.status === "RESOLVED" || m.status === "ADMIN_RESOLVED";
          const claimable = settled ? (m.yesWon ? yes : no) : 0n;
          return (
            <Link key={m.address.toBase58()} href={`/market/${m.address.toBase58()}`} className="block rounded-xl border border-stone-200 bg-white p-4 hover:border-canopy-600/40">
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium">{m.feed?.label} {comparatorWord(m.comparator)} {fmtPrice(m.strike, m.expo)}</p>
                <Badge kind={kind} />
              </div>
              <p className="mt-1 text-sm text-stone-600 tabular-nums">{fmtUsdc(yes)} YES · {fmtUsdc(no)} NO</p>
              {settled && <p className={`mt-1 text-sm font-medium ${claimable > 0n ? "text-canopy-700" : "text-stone-500"}`}>{claimable > 0n ? `Claimable: ${fmtUsdc(claimable)} test-USDC →` : "Settled — nothing to claim"}</p>}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
