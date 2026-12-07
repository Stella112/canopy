"use client";
import { use, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { Badge } from "@/components/Badge";
import { CoverDisclosure } from "@/components/Disclosures";
import { TxStatus } from "@/components/TxStatus";
import { useSendTx } from "@/components/useSendTx";
import { countdown, useCoverMarkets, useNow } from "@/components/useCanopy";
import { comparatorWord, fmtPrice, fmtUsdc, tokenBalance, userAtas, pdasFromMarket, type CoverMarket } from "@/lib/canopy";
import {
  cancelTx, depositTx, executeTx, fetchMember, fetchPool, poolClaimTx, proposeTx, quoteVaultBuy, voteTx, withdrawTx, type Member, type Pool,
} from "@/lib/pool";

const pct = (a: bigint, b: bigint) => (b === 0n ? 0 : Number((a * 10000n) / b) / 100);
const toRaw = (s: string) => { const v = Number(s); return Number.isFinite(v) && v > 0 ? BigInt(Math.round(v * 1e6)) : 0n; };

export default function PoolPage({ params }: { params: Promise<{ address: string }> }) {
  const { address } = use(params);
  const poolKey = useMemo(() => { try { return new PublicKey(address); } catch { return null; } }, [address]);
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const tx = useSendTx();
  const now = useNow();
  const { markets } = useCoverMarkets(20000);
  const [pool, setPool] = useState<Pool | null | undefined>(undefined);
  const [me, setMe] = useState<Member | null>(null);
  const [myUsdc, setMyUsdc] = useState<bigint | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!poolKey) return;
    try {
      const p = await fetchPool(connection, poolKey); setPool(p); setErr(null);
      if (publicKey && p) {
        setMe(await fetchMember(connection, poolKey, publicKey));
        setMyUsdc(await tokenBalance(connection, userAtas(publicKey, pdasFromMarket(PublicKey.default)).collateral));
      }
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  }, [connection, poolKey, publicKey]);
  useEffect(() => { load(); const t = setInterval(load, 6000); return () => clearInterval(t); }, [load, tx.sig]);

  if (!poolKey) return <p className="rounded-lg bg-red-50 p-4 text-red-800">Not a valid pool address.</p>;
  if (err) return <p className="rounded-lg bg-red-50 p-4 text-red-800">Could not load pool: {err}</p>;
  if (pool === undefined) return <p className="text-stone-500">Loading pool from devnet…</p>;
  if (pool === null) return <p className="rounded-lg bg-stone-100 p-4">Pool not found. <Link href="/pools" className="underline">Back to pools</Link></p>;

  const myValue = me && pool.totalShares > 0n ? (me.shares * pool.usdc) / pool.totalShares : 0n;
  const propMarket = markets?.find((x) => x.pmMarket.equals(pool.propMarket));
  const posMarket = markets?.find((x) => x.pmMarket.equals(pool.positionMarket));
  const passes = pool.totalShares > 0n && pool.propYesShares * 10000n > pool.totalShares * BigInt(pool.thresholdBps);
  const circleUrl = typeof window !== "undefined" ? `${window.location.origin}/circle?p=${pool.address.toBase58()}${markets ? "&m=" + markets.filter((x) => x.status === "OPEN" && x.expiry > now).slice(0, 4).map((x) => x.address.toBase58()).join(",") : ""}` : "";

  return (
    <div className="grid gap-6 md:grid-cols-5">
      <section className="space-y-4 md:col-span-3">
        <div className="flex flex-wrap items-center gap-2"><Badge kind="LIVE (devnet)" /><Badge kind={pool.state === "IDLE" ? "OPEN" : pool.state === "PROPOSED" ? "EXPIRED" : "RESOLVED"}>{pool.state}</Badge></div>
        <h1 className="text-2xl font-semibold">{pool.name}</h1>
        <div className="grid grid-cols-3 gap-3 text-sm">
          <Stat label="Pool funds" value={`${fmtUsdc(pool.usdc)}`} sub="test-USDC" />
          <Stat label="Members" value={String(pool.memberCount)} sub={`${fmtUsdc(pool.totalShares)} shares`} />
          <Stat label="Approval" value={`>${pool.thresholdBps / 100}%`} sub="of shares" />
        </div>

        {pool.state === "PROPOSED" && (
          <div className="rounded-xl border border-violet-200 bg-violet-50 p-4 text-sm">
            <p className="font-semibold">Proposal #{pool.proposalId.toString()}: buy cover with {fmtUsdc(pool.propAmount)} test-USDC</p>
            <p className="mt-1">{propMarket ? <>Pays if {propMarket.feed?.label} is {comparatorWord(propMarket.comparator)} {fmtPrice(propMarket.strike, propMarket.expo)} at expiry ({countdown(propMarket.expiry - now)}).</> : "Market loading…"}</p>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white"><div className="h-full bg-canopy-600" style={{ width: `${pct(pool.propYesShares, pool.totalShares)}%` }} /></div>
            <p className="mt-1 text-stone-600">{pct(pool.propYesShares, pool.totalShares)}% approve · needs more than {pool.thresholdBps / 100}%</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {me && me.shares > 0n && me.lastVoted !== pool.proposalId && <Btn onClick={() => tx.send(voteTx(publicKey!, pool.address), "Vote YES")} busy={tx.busy}>Approve</Btn>}
              {me && me.lastVoted === pool.proposalId && <span className="rounded-lg bg-white px-3 py-2 text-stone-600">You approved ✓</span>}
              {passes && <Btn onClick={() => tx.send(executeTx(pool.address, pool.propMarket), "Execute purchase")} busy={tx.busy}>Execute purchase</Btn>}
              {publicKey && pool.proposer.equals(publicKey) && <Btn secondary onClick={() => tx.send(cancelTx(publicKey, pool.address), "Cancel proposal")} busy={tx.busy}>Cancel</Btn>}
            </div>
          </div>
        )}

        {pool.state === "HOLDING" && (
          <div className="rounded-xl border border-canopy-600/30 bg-canopy-50 p-4 text-sm">
            <p className="font-semibold">The pool holds cover</p>
            {posMarket ? (
              <>
                <p className="mt-1">Pays if {posMarket.feed?.label} is {comparatorWord(posMarket.comparator)} {fmtPrice(posMarket.strike, posMarket.expo)}. Market: {posMarket.status === "OPEN" ? (posMarket.expiry > now ? `expires in ${countdown(posMarket.expiry - now)}` : "expired, awaiting Pyth settlement") : posMarket.status}.</p>
                <Link className="underline" href={`/market/${posMarket.address.toBase58()}`}>Market details</Link>
                {(posMarket.status === "RESOLVED" || posMarket.status === "ADMIN_RESOLVED") && (
                  <div className="mt-3"><p>{posMarket.yesWon ? "YES won — the pool's cover paid out." : "NO won — the cover expired worthless."}</p>
                    <Btn onClick={() => tx.send(poolClaimTx(pool.address, pool.positionMarket), "Claim into pool")} busy={tx.busy}>Claim into the pool</Btn></div>
                )}
              </>
            ) : <p>Loading market…</p>}
            <p className="mt-2 text-xs text-stone-500">After settlement Canopy&apos;s keeper claims the payout into the pool automatically (anyone may trigger it; the money can only go to this pool&apos;s vault). Deposits and withdrawals reopen after the claim.</p>
          </div>
        )}

        {pool.state === "IDLE" && me && me.shares > 0n && markets && <ProposeBox pool={pool} markets={markets.filter((x) => x.status === "OPEN" && x.expiry > now + 60)} send={tx.send} busy={tx.busy} />}
        <TxStatus {...tx} />

        <div className="rounded-xl border border-stone-200 bg-white p-4 text-sm">
          <h2 className="font-semibold">Share this pool as a Circle</h2>
          <p className="mt-1 text-stone-600">Anyone with the link sees the same pool and watchlist. No accounts, no server — the link carries everything.</p>
          <div className="mt-2 flex gap-2">
            <input aria-label="Circle link" readOnly value={circleUrl} className="w-full rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 font-mono text-xs" />
            <button onClick={() => navigator.clipboard.writeText(circleUrl)} className="rounded-lg bg-stone-800 px-3 text-white">Copy</button>
          </div>
        </div>
      </section>

      <aside className="space-y-4 md:col-span-2">
        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <h2 className="font-semibold">Your share</h2>
          {!publicKey ? <p className="mt-2 text-sm text-stone-600">Connect a wallet (Devnet) to join.</p> : (
            <>
              <p className="mt-1 text-sm">{me ? <>{fmtUsdc(me.shares)} shares · worth <span className="font-semibold">{fmtUsdc(myValue)} test-USDC</span> ({pct(me.shares, pool.totalShares)}%)</> : "Not a member yet."}</p>
              <p className="text-xs text-stone-500">Wallet: {myUsdc === null ? "…" : fmtUsdc(myUsdc)} test-USDC</p>
              {pool.state === "IDLE" ? <MoneyBox pool={pool} me={me} send={tx.send} busy={tx.busy} wallet={publicKey} /> :
                <p className="mt-3 rounded-lg bg-stone-100 p-3 text-sm text-stone-600">Deposits and withdrawals are paused while a purchase is {pool.state === "PROPOSED" ? "being voted on" : "open"}.</p>}
            </>
          )}
        </div>
        <CoverDisclosure compact />
      </aside>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return <div className="rounded-lg bg-white p-3 ring-1 ring-stone-200"><p className="text-stone-500">{label}</p><p className="text-lg font-semibold tabular-nums">{value}</p><p className="text-xs text-stone-500">{sub}</p></div>;
}
function Btn({ children, onClick, busy, secondary }: { children: React.ReactNode; onClick: () => void; busy: boolean; secondary?: boolean }) {
  return <button onClick={onClick} disabled={busy} className={`rounded-lg px-3 py-2 font-medium disabled:opacity-50 ${secondary ? "bg-white text-stone-700 ring-1 ring-stone-300" : "bg-canopy-600 text-white hover:bg-canopy-700"}`}>{children}</button>;
}

type SendFn = ReturnType<typeof useSendTx>["send"];
function MoneyBox({ pool, me, send, busy, wallet }: { pool: Pool; me: Member | null; send: SendFn; busy: boolean; wallet: PublicKey }) {
  const [amt, setAmt] = useState("10");
  const raw = toRaw(amt);
  const sharesForAll = me?.shares ?? 0n;
  return (
    <div className="mt-3 space-y-2">
      <label className="block text-sm">Deposit (test-USDC)
        <input inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 tabular-nums" />
      </label>
      <button disabled={busy || raw === 0n} onClick={() => send(depositTx(wallet, pool.address, raw, !me), me ? "Deposit" : "Join + deposit")}
        className="w-full rounded-lg bg-canopy-600 px-4 py-2.5 font-medium text-white hover:bg-canopy-700 disabled:opacity-50">{me ? "Deposit" : "Join pool & deposit"}</button>
      {me && me.shares > 0n && (
        <button disabled={busy} onClick={() => send(withdrawTx(wallet, pool.address, sharesForAll), "Withdraw all")}
          className="w-full rounded-lg bg-white px-4 py-2.5 font-medium text-stone-800 ring-1 ring-stone-300 disabled:opacity-50">Withdraw my full share</button>
      )}
    </div>
  );
}

function ProposeBox({ pool, markets, send, busy }: { pool: Pool; markets: CoverMarket[]; send: SendFn; busy: boolean }) {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const [sel, setSel] = useState<string>(markets[0]?.address.toBase58() ?? "");
  const [amt, setAmt] = useState("10");
  const [q, setQ] = useState<{ yesOut: bigint; minOut: bigint } | null>(null);
  const [qerr, setQerr] = useState<string | null>(null);
  const m = markets.find((x) => x.address.toBase58() === sel);
  const raw = toRaw(amt);
  useEffect(() => {
    setQ(null); setQerr(null);
    if (!publicKey || !m || raw === 0n || raw > pool.usdc) return;
    const t = setTimeout(() => quoteVaultBuy(connection, publicKey, pool.address, m.pmMarket, raw).then(setQ).catch((e) => setQerr(e.message)), 400);
    return () => clearTimeout(t);
  }, [connection, publicKey, sel, raw]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!markets.length) return <p className="rounded-lg bg-stone-100 p-3 text-sm text-stone-600">No open markets to propose right now.</p>;
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4 text-sm">
      <h2 className="font-semibold">Propose buying cover for the pool</h2>
      <select aria-label="Market to buy cover on" value={sel} onChange={(e) => setSel(e.target.value)} className="mt-2 w-full rounded-lg border border-stone-300 px-3 py-2">
        {markets.map((x) => <option key={x.address.toBase58()} value={x.address.toBase58()}>{x.feed?.label} {comparatorWord(x.comparator)} {fmtPrice(x.strike, x.expo)}</option>)}
      </select>
      <label className="mt-2 block">Spend from pool (test-USDC, max {fmtUsdc(pool.usdc)})
        <input inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 tabular-nums" />
      </label>
      {raw > pool.usdc && <p className="mt-1 text-red-700">More than the pool holds.</p>}
      {q && <p className="mt-2 rounded-lg bg-canopy-50 p-2">Live AMM quote: the pool receives <span className="font-semibold">{fmtUsdc(q.yesOut)} YES</span> (pays {fmtUsdc(q.yesOut)} test-USDC if true at expiry). Execution is protected at ≥97% of the quoted swap.</p>}
      {qerr && <p className="mt-2 text-red-700">{qerr}</p>}
      <button disabled={busy || !q || !m} onClick={() => m && q && publicKey && send(proposeTx(publicKey, pool.address, m.pmMarket, raw, q.minOut), "Propose")}
        className="mt-3 w-full rounded-lg bg-canopy-600 px-4 py-2.5 font-medium text-white hover:bg-canopy-700 disabled:opacity-50">Propose (counts as your vote)</button>
    </div>
  );
}
