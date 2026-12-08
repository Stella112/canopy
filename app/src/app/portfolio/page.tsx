"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { Badge } from "@/components/Badge";
import { DemoWalletButton } from "@/components/DemoWalletButton";
import { statusKind } from "@/components/MarketCard";
import { cents, useCoverMarkets, useEconMarkets, useNow, useSidePrices } from "@/components/useCanopy";
import { asCover, econQuestion, type EconMarket } from "@/lib/economy";
import { usePools } from "@/components/usePools";
import { buildClaimTx, comparatorWord, explorerTx, fmtPrice, fmtUsdc, pdasFromMarket, type CoverMarket } from "@/lib/canopy";
import { mintIndex, walletBalances, walletHistory, type HistoryItem } from "@/lib/portfolio";

type Pos = { m: CoverMarket; side: "YES" | "NO"; bal: bigint; cost: bigint; buys: number };
const TABS = ["Active", "Settled", "History", "Pools"] as const;

const usd = (raw: bigint) => `${raw < 0n ? "−" : ""}${fmtUsdc(raw < 0n ? -raw : raw)}`;
// Economy (official-data) markets share the CoverMarket shape via asCover; this map gives them their own title and page.
const ECON = new Map<string, EconMarket>();
const econOf = (m: CoverMarket) => ECON.get(m.pmMarket.toBase58());
const title = (m: CoverMarket) => { const e = econOf(m); return e ? econQuestion(e) : `${m.feed?.label ?? "Price"} ${comparatorWord(m.comparator)} ${fmtPrice(m.strike, m.expo)}`; };
const hrefOf = (m: CoverMarket) => (econOf(m) ? `/economy/${m.pmMarket.toBase58()}` : `/market/${m.address.toBase58()}`);
const settledOf = (m: CoverMarket) => m.status === "RESOLVED" || m.status === "ADMIN_RESOLVED";

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4">
      <p className="text-xs uppercase tracking-wide text-stone-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {sub && <p className="text-xs text-stone-500">{sub}</p>}
    </div>
  );
}

function ActiveRow({ p }: { p: Pos }) {
  const sp = useSidePrices(p.m);
  const now = useNow(10000);
  const px = sp ? (p.side === "YES" ? sp.yes : sp.no) : null;
  const mark = px !== null ? BigInt(Math.round(Number(p.bal) * px)) : null;
  return (
    <Link href={hrefOf(p.m)} className="block rounded-xl border border-stone-200 bg-white p-4 hover:border-canopy-600/40">
      <div className="flex items-center justify-between gap-2">
        <p className="font-medium">{title(p.m)}</p>
        <Badge kind={statusKind(p.m, now)} />
      </div>
      <p className="mt-1 text-sm text-stone-600 tabular-nums">
        <span className={`font-semibold ${p.side === "YES" ? "text-canopy-700" : "text-stone-800"}`}>{p.side}</span> · {fmtUsdc(p.bal)} tokens
        {p.cost > 0n && <> · cost {fmtUsdc(p.cost)}</>}
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
        <div><p className="text-xs text-stone-500">Pays if {p.side} wins</p><p className="font-semibold tabular-nums">{fmtUsdc(p.bal)}</p></div>
        <div><p className="text-xs text-stone-500">Indicative mark{px !== null ? ` (${cents(px)})` : ""}</p><p className="font-semibold tabular-nums">{mark !== null ? fmtUsdc(mark) : "…"}</p></div>
        {mark !== null && p.cost > 0n && (
          <div><p className="text-xs text-stone-500">Indicative P&amp;L</p><p className={`font-semibold tabular-nums ${mark >= p.cost ? "text-canopy-700" : "text-red-700"}`}>{mark >= p.cost ? "+" : ""}{usd(mark - p.cost)}</p></div>
        )}
      </div>
    </Link>
  );
}

function SettledRow({ p, onClaimed }: { p: Pos; onClaimed: () => void }) {
  const { connection } = useConnection();
  const { publicKey, signTransaction } = useWallet();
  const [st, setSt] = useState<{ busy?: boolean; sig?: string; err?: string }>({});
  const won = (p.side === "YES") === p.m.yesWon;
  async function claim() {
    if (!publicKey || !signTransaction) return;
    try {
      setSt({ busy: true });
      const tx = buildClaimTx(publicKey, pdasFromMarket(p.m.pmMarket));
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
      tx.feePayer = publicKey; tx.recentBlockhash = blockhash;
      const sig = await connection.sendRawTransaction((await signTransaction(tx)).serialize());
      const c = await connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
      if (c.value.err) throw new Error(`Claim failed on-chain: ${JSON.stringify(c.value.err)} (${sig})`);
      setSt({ sig }); onClaimed();
    } catch (e) { setSt({ err: e instanceof Error ? e.message : String(e) }); }
  }
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <Link href={hrefOf(p.m)} className="font-medium hover:underline">{title(p.m)}</Link>
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${won ? "bg-canopy-100 text-canopy-700" : "bg-stone-200 text-stone-600"}`}>{won ? "Won" : "Lost"}</span>
      </div>
      <p className="mt-1 text-sm text-stone-600 tabular-nums">{p.side} · {fmtUsdc(p.bal)} tokens{p.cost > 0n && <> · cost {fmtUsdc(p.cost)}</>} · {p.m.yesWon ? "YES" : "NO"} won</p>
      {won && !st.sig && (
        <button onClick={claim} disabled={st.busy} className="mt-3 w-full rounded-lg bg-canopy-600 px-4 py-2.5 font-medium text-white hover:bg-canopy-700 disabled:opacity-50 sm:w-auto">
          {st.busy ? "Claiming…" : `Claim ${fmtUsdc(p.bal)} test-USDC`}
        </button>
      )}
      {st.sig && <p className="mt-2 text-sm text-canopy-700">Claimed. <a className="underline" href={explorerTx(st.sig)} target="_blank" rel="noreferrer">Transaction {st.sig.slice(0, 8)}…</a></p>}
      {st.err && <p role="alert" className="mt-2 rounded-lg bg-red-50 p-3 text-sm text-red-800">{st.err}</p>}
    </div>
  );
}

export default function PortfolioPage() {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const { markets: coverMarkets, error } = useCoverMarkets(30000);
  const { markets: econMarkets } = useEconMarkets(30000);
  const markets = useMemo(() => {
    if (!coverMarkets) return null;
    for (const e of econMarkets ?? []) ECON.set(e.pmMarket.toBase58(), e);
    return [...coverMarkets, ...(econMarkets ?? []).map(asCover)];
  }, [coverMarkets, econMarkets]);
  const { pools, members } = usePools();
  const [bals, setBals] = useState<Map<string, bigint> | null>(null);
  const [hist, setHist] = useState<HistoryItem[] | null>(null);
  const [histErr, setHistErr] = useState<string | null>(null);
  const [histDone, setHistDone] = useState(false);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Active");
  const [bump, setBump] = useState(0);
  const key = publicKey?.toBase58();
  const marketsKey = markets?.length ?? 0;

  const load = useCallback(() => {
    if (!publicKey || !markets) return;
    walletBalances(connection, publicKey).then(setBals).catch(() => setBals(new Map()));
    setHistDone(false);
    walletHistory(connection, publicKey, markets, 60, (h) => setHist(h)).then((h) => { setHist(h); setHistErr(null); setHistDone(true); })
      .catch((e) => setHistErr(e instanceof Error ? e.message : String(e)));
  }, [connection, key, marketsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load, bump]);

  const positions = useMemo(() => {
    if (!markets || !bals) return null;
    const idx = mintIndex(markets);
    const out: Pos[] = [];
    for (const [mint, bal] of bals) {
      const leg = idx.get(mint);
      if (!leg || bal < 10_000n) continue; // ignore dust under 0.01 token left by swap rounding
      const buys = (hist ?? []).filter((h) => h.market?.address.equals(leg.market.address) && h.kind === `Buy ${leg.side}`);
      // Average cost: after a partial sale, only the share of the cost behind the tokens still held remains.
      const paid = buys.reduce((a, h) => a - h.usdc, 0n), bought = buys.reduce((a, h) => a + h.tokens, 0n);
      const cost = bought > 0n ? (paid * (bal < bought ? bal : bought)) / bought : paid;
      out.push({ m: leg.market, side: leg.side, bal, cost, buys: buys.length });
    }
    return out.sort((a, b) => a.m.expiry - b.m.expiry);
  }, [markets, bals, hist]);

  const myPools = useMemo(() => (members ?? [])
    .filter((x) => publicKey && x.wallet.equals(publicKey) && x.shares > 0n)
    .map((x) => { const p = (pools ?? []).find((q) => q.address.equals(x.pool)); return p ? { p, value: p.totalShares > 0n ? (x.shares * p.usdc) / p.totalShares : 0n } : null; })
    .filter((x): x is NonNullable<typeof x> => !!x), [members, pools, key]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!publicKey) return (
    <div className="mx-auto max-w-md space-y-3 rounded-xl border border-stone-200 bg-white p-6 text-center">
      <h1 className="text-xl font-semibold">Your portfolio</h1>
      <p className="text-sm text-stone-600">Connect a wallet (set to Devnet) to see positions, claims and history, or try it with no install:</p>
      <DemoWalletButton />
    </div>
  );

  const active = (positions ?? []).filter((p) => !settledOf(p.m));
  const settled = (positions ?? []).filter((p) => settledOf(p.m));
  const claimable = settled.filter((p) => (p.side === "YES") === p.m.yesWon).reduce((a, p) => a + p.bal, 0n);
  const maxPayout = active.reduce((a, p) => a + p.bal, 0n);
  const claims = (hist ?? []).filter((h) => h.kind === "Claim").reduce((a, h) => a + h.usdc, 0n);
  const poolValue = myPools.reduce((a, x) => a + x.value, 0n);
  const loading = !positions;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Your portfolio</h1>
        <p className="text-sm text-stone-600">Balances read from your wallet on devnet. Cost and history come from your last 60 transactions. Test-USDC only.</p>
      </div>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Active positions" value={loading ? "…" : String(active.length)} sub={loading ? undefined : `pay up to ${fmtUsdc(maxPayout)} if they win`} />
        <Tile label="Claimable now" value={loading ? "…" : fmtUsdc(claimable)} sub="test-USDC from settled wins" />
        <Tile label="Claimed so far" value={hist ? fmtUsdc(claims) : "…"} sub={histDone ? "test-USDC paid out to you" : "reading your history…"} />
        <Tile label="In pools" value={pools ? fmtUsdc(poolValue) : "…"} sub={`${myPools.length} pool${myPools.length === 1 ? "" : "s"}, your share`} />
      </div>

      <div role="tablist" className="flex gap-1 border-b border-stone-200">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${tab === t ? "border-canopy-600 font-medium text-canopy-700" : "border-transparent text-stone-500 hover:text-stone-800"}`}>
            {t}{t === "Active" && positions ? ` (${active.length})` : t === "Settled" && positions ? ` (${settled.length})` : ""}
          </button>
        ))}
      </div>

      {tab === "Active" && (
        <div className="space-y-3">
          {loading && <div className="h-28 animate-pulse rounded-xl bg-stone-200/60" />}
          {positions && active.length === 0 && <p className="rounded-xl border border-dashed border-stone-300 p-6 text-center text-stone-500">No open positions. <Link href="/explore" className="font-medium text-canopy-700 underline">Explore markets</Link> or <Link href="/protect" className="font-medium text-canopy-700 underline">protect a position</Link>.</p>}
          {active.map((p) => <ActiveRow key={`${p.m.address.toBase58()}-${p.side}`} p={p} />)}
          {active.length > 0 && <p className="text-xs text-stone-500">Indicative mark = tokens × the price of a $1 buy on the pm-AMM now. You can&apos;t sell before settlement yet, so it is not a price you can get; what you can count on is the payout if your side wins.</p>}
        </div>
      )}

      {tab === "Settled" && (
        <div className="space-y-3">
          {positions && settled.length === 0 && <p className="rounded-xl border border-dashed border-stone-300 p-6 text-center text-stone-500">Nothing settled with an unclaimed balance. Claimed payouts are in History.</p>}
          {settled.map((p) => <SettledRow key={`${p.m.address.toBase58()}-${p.side}`} p={p} onClaimed={() => setTimeout(() => setBump((n) => n + 1), 1500)} />)}
        </div>
      )}

      {tab === "History" && (
        <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
          {histErr && <p className="p-3 text-sm text-red-800">Could not load history: {histErr}</p>}
          {!histDone && !histErr && <p className="p-3 text-sm text-stone-500">Reading your transactions from devnet{hist ? ` (${hist.length} found so far)` : ""}…</p>}
          {histDone && hist && hist.length === 0 && <p className="p-6 text-center text-sm text-stone-500">No Canopy transactions yet.</p>}
          {hist && hist.length > 0 && (
            <table className="w-full text-sm">
              <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-stone-500">
                <tr><th className="px-3 py-2">When</th><th className="px-3 py-2">What</th><th className="hidden px-3 py-2 sm:table-cell">Market</th><th className="px-3 py-2 text-right">test-USDC</th><th className="px-3 py-2"><span className="sr-only">Explorer</span></th></tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {hist.map((h) => (
                  <tr key={h.sig}>
                    <td className="px-3 py-2 text-xs text-stone-500">{h.time ? new Date(h.time * 1000).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : ""}</td>
                    <td className="px-3 py-2">{h.kind}</td>
                    <td className="hidden px-3 py-2 text-stone-600 sm:table-cell">{h.market ? title(h.market) : "—"}</td>
                    <td className={`px-3 py-2 text-right tabular-nums ${h.usdc > 0n ? "text-canopy-700" : ""}`}>{h.usdc === 0n ? "—" : `${h.usdc > 0n ? "+" : ""}${usd(h.usdc)}`}</td>
                    <td className="px-3 py-2 text-right"><a className="text-xs text-canopy-700 underline" href={explorerTx(h.sig)} target="_blank" rel="noreferrer">tx ↗</a></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === "Pools" && (
        <div className="space-y-3">
          {myPools.length === 0 && <p className="rounded-xl border border-dashed border-stone-300 p-6 text-center text-stone-500">You&apos;re not in a pool yet. <Link href="/pools" className="font-medium text-canopy-700 underline">See pools</Link>.</p>}
          {myPools.map(({ p, value }) => (
            <Link key={p.address.toBase58()} href={`/pool/${p.address.toBase58()}`} className="block rounded-xl border border-stone-200 bg-white p-4 hover:border-canopy-600/40">
              <div className="flex items-center justify-between"><p className="font-medium">{p.name}</p><span className="text-xs text-stone-500">{p.state.toLowerCase()}</span></div>
              <p className="mt-1 text-sm text-stone-600 tabular-nums">Your share is worth {fmtUsdc(value)} test-USDC · {p.memberCount} members · {fmtUsdc(p.usdc)} in vault</p>
            </Link>
          ))}
        </div>
      )}
      <p className="text-xs text-stone-500">Times are in your local time zone. Every history row links to the Solana explorer (devnet).</p>
    </div>
  );
}
