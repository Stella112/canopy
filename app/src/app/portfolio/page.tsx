"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { DemoWalletButton } from "@/components/DemoWalletButton";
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
  const [balanceError, setBalanceError] = useState<string | null>(null);
  const [tab, setTab] = useState<"active" | "settled" | "all">("all");
  const now = useNow();
  useEffect(() => {
    let cancelled = false;
    setRows(null);
    setBalanceError(null);
    if (!publicKey || !markets) return;
    Promise.all(markets.map(async (m) => {
      const a = userAtas(publicKey, pdasFromMarket(m.pmMarket));
      const [yes, no] = await Promise.all([tokenBalance(connection, a.yes), tokenBalance(connection, a.no)]);
      return { m, yes, no };
    })).then((r) => { if (!cancelled) setRows(r.filter((x) => x.yes > 0n || x.no > 0n)); })
      .catch(() => { if (!cancelled) setBalanceError("Unable to load balances. Please retry shortly."); });
    return () => { cancelled = true; };
  }, [connection, publicKey, markets]);

  if (!publicKey) return <section className="rounded-2xl border border-canopy-100 bg-canopy-50 p-8 text-center"><h1 className="text-2xl font-semibold text-canopy-900">Your protection, in one place</h1><p className="mt-2 text-sm text-stone-600">Connect a devnet wallet to track positions and payouts, or try Canopy with test funds.</p><div className="mt-5 flex justify-center"><DemoWalletButton /></div></section>;
  const isSettled = (m: CoverMarket) => m.status === "RESOLVED" || m.status === "ADMIN_RESOLVED";
  const claimableTotal = rows?.reduce((sum, {m,yes,no}) => sum + (isSettled(m) ? (m.yesWon ? yes : no) : 0n), 0n);
  const activeCount = rows?.filter(({m}) => !isSettled(m)).length;
  const visible = rows?.filter(({m}) => tab === "all" || (tab === "settled" ? isSettled(m) : !isSettled(m)));
  return (
    <div className="space-y-4">
      <header><p className="text-xs font-semibold uppercase tracking-widest text-canopy-700">Portfolio · Devnet</p><h1 className="mt-1 text-3xl font-semibold">Your protection</h1><p className="mt-1 text-sm text-stone-600">Track your positions and eligible payouts. All amounts are test funds.</p></header>
      <section className="grid gap-3 sm:grid-cols-3" aria-label="Portfolio summary">
        <div className="rounded-2xl bg-canopy-900 p-5 text-white"><p className="text-sm text-canopy-100">Claimable payouts</p><p className="mt-2 text-3xl font-semibold tabular-nums">{claimableTotal === undefined ? "—" : fmtUsdc(claimableTotal)}</p><p className="mt-1 text-xs text-canopy-100">test-USDC</p></div>
        <div className="rounded-2xl border border-stone-200 bg-white p-5"><p className="text-sm text-stone-600">Unsettled positions</p><p className="mt-2 text-3xl font-semibold tabular-nums">{activeCount ?? "—"}</p></div>
        <div className="rounded-2xl border border-stone-200 bg-white p-5"><p className="text-sm text-stone-600">Markets held</p><p className="mt-2 text-3xl font-semibold tabular-nums">{rows?.length ?? "—"}</p></div>
      </section>
      <div className="flex flex-wrap gap-2" aria-label="Filter positions">{(["all","active","settled"] as const).map((t) => <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)} className={`rounded-full px-4 py-2 text-sm font-medium ${tab === t ? "bg-canopy-900 text-white" : "border border-stone-200 bg-white text-stone-700"}`}>{t === "all" ? "All positions" : t === "active" ? "Unsettled" : "Settled"}</button>)}</div>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {balanceError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{balanceError}</p>}
      {!rows && !balanceError && !error && <p className="text-stone-500">Loading your positions…</p>}
      {rows?.length === 0 && <p className="rounded-lg border border-dashed border-stone-300 p-6 text-center text-stone-500">No cover yet. <Link href="/protect" className="underline">Protect a position</Link>.</p>}
      <div className="space-y-3">
        {rows && rows.length > 0 && visible?.length === 0 && <p className="rounded-xl border border-dashed border-stone-300 p-6 text-center text-sm text-stone-500">No positions in this view.</p>}
        {visible?.map(({ m, yes, no }) => {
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
              {settled && <p className={`mt-1 text-sm font-medium ${claimable > 0n ? "text-canopy-700" : "text-stone-500"}`}>{claimable > 0n ? `Claim ${fmtUsdc(claimable)} test-USDC on market page →` : "Settled — nothing to claim"}</p>}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
