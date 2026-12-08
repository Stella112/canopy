"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { Badge } from "@/components/Badge";
import { FaucetButton } from "@/components/FaucetButton";
import { DemoWalletButton } from "@/components/DemoWalletButton";
import { PriceText } from "@/components/PriceText";
import { usePythPriceStatus } from "@/components/useCanopy";
import { useSendTx } from "@/components/useSendTx";
import { buildCreateUserMarketTx, buildDepositTx, collateralMint, explorerTx, fmtPrice, fmtUsdc, tokenBalance, type Feed } from "@/lib/canopy";

const EXPIRIES = [
  { label: "10 minutes", secs: 600 },
  { label: "1 hour", secs: 3600 },
  { label: "1 day", secs: 86_400 },
  { label: "7 days", secs: 7 * 86_400 },
];

/** Any wallet creates a Cover market (canopy_cover.create_user_market) and seeds it with its own test-USDC. */
export function CreateMarketPanel({ feed }: { feed: Feed }) {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const { price, error: priceErr } = usePythPriceStatus(feed);
  const [cmp, setCmp] = useState<0 | 1>(0);
  const [strike, setStrike] = useState("");
  const [expiry, setExpiry] = useState(EXPIRIES[1].secs);
  const [seed, setSeed] = useState("50");
  const [usdc, setUsdc] = useState<bigint | null>(null);
  const [created, setCreated] = useState<{ market: PublicKey; coverMarket: PublicKey; sig: string } | null>(null);
  const [seedSig, setSeedSig] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const tx = useSendTx();

  useEffect(() => {
    const bump = () => setRefresh((n) => n + 1);
    window.addEventListener("canopy:funded", bump);
    return () => window.removeEventListener("canopy:funded", bump);
  }, []);

  useEffect(() => {
    if (!publicKey) return;
    tokenBalance(connection, getAssociatedTokenAddressSync(collateralMint(), publicKey, true)).then(setUsdc).catch(() => setUsdc(null));
  }, [connection, publicKey, seedSig, refresh]);

  const spotText = price ? fmtPrice(price.price, price.expo).replace(/,/g, "") : "";
  const strikeNum = Number(strike || spotText);
  const strikeRaw = price && strikeNum > 0 ? BigInt(Math.round(strikeNum * 10 ** -price.expo)) : 0n;
  const seedRaw = (() => { const v = Number(seed); return Number.isFinite(v) && v > 0 ? BigInt(Math.round(v * 1e6)) : 0n; })();
  const ageSecs = price ? Math.floor(Date.now() / 1000) - price.publishTime : 0;

  async function create() {
    if (!publicKey || !price || strikeRaw <= 0n) return;
    const endTs = Math.floor(Date.now() / 1000) + expiry;
    const b = buildCreateUserMarketTx(publicKey, { feed, comparator: cmp, strike: strikeRaw, expo: price.expo, endTs, initialPriceBps: 5000 });
    const sig = await tx.send(b.tx, "Create market");
    if (sig) setCreated({ market: b.market, coverMarket: b.coverMarket, sig });
  }
  async function addSeed() {
    if (!publicKey || !created || seedRaw <= 0n) return;
    const sig = await tx.send(buildDepositTx(publicKey, created.market, seedRaw), "Add liquidity");
    if (sig) setSeedSig(sig);
  }

  const btn = "rounded-lg px-3 py-1.5 text-sm ring-1";
  const on = "bg-canopy-600 text-white ring-canopy-600";
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2"><p className="font-medium">Create a {feed.label} market yourself</p><Badge kind="LIVE (devnet)" /></div>
      <p className="text-stone-600">Pyth price now: <PriceText price={price} error={priceErr} />{price && ageSecs > 120 && <span className="text-amber-700"> · last update {Math.round(ageSecs / 60)} min ago (market may be closed)</span>}</p>
      {!publicKey && <div className="space-y-2 rounded-lg bg-stone-100 p-3 text-stone-600"><p>Connect a wallet (set to Devnet) to create a market — or try with no install:</p><DemoWalletButton /></div>}
      {publicKey && !created && (
        <>
          <div className="flex flex-wrap gap-2">
            {([0, 1] as const).map((c) => (
              <button key={c} onClick={() => setCmp(c)} aria-pressed={cmp === c} className={`${btn} ${cmp === c ? on : "bg-white ring-stone-300"}`}>Pays if it ends {c === 0 ? "below" : "above"}</button>
            ))}
          </div>
          <label className="block">Price level<input inputMode="decimal" value={strike} onChange={(e) => setStrike(e.target.value)} placeholder={spotText}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 tabular-nums" /></label>
          <div className="flex flex-wrap gap-2">
            {EXPIRIES.map((e) => (
              <button key={e.secs} onClick={() => setExpiry(e.secs)} aria-pressed={expiry === e.secs} className={`${btn} ${expiry === e.secs ? on : "bg-white ring-stone-300"}`}>{e.label}</button>
            ))}
          </div>
          <p className="text-xs text-stone-500">
            Rule (fixed on-chain): settles from the first Pyth {feed.label} update in the 5 minutes after expiry whose confidence is within 0.5% of the price.
            If none arrives, the market is marked UNRESOLVED. You pay the account rent in devnet SOL (about 0.03 SOL in our test).
          </p>
          <button onClick={create} disabled={tx.busy || !price || strikeRaw <= 0n} className="w-full rounded-lg bg-canopy-600 px-4 py-2.5 font-medium text-white hover:bg-canopy-700 disabled:opacity-50">
            {tx.busy ? "Approve in wallet…" : `Create: pays if ${feed.key} ends ${cmp === 0 ? "below" : "above"} ${strike || spotText || "…"}`}
          </button>
        </>
      )}
      {created && (
        <div className="space-y-3 rounded-lg bg-canopy-50 p-3 ring-1 ring-canopy-600/20">
          <p className="font-medium text-canopy-700">Market created. <a className="underline" href={explorerTx(created.sig)} target="_blank" rel="noreferrer">Transaction {created.sig.slice(0, 8)}…</a></p>
          {!seedSig && (
            <>
              <p className="text-stone-700">Step 2 · Add liquidity so people can buy. You become the liquidity provider: at 0% fees, providers are expected to lose part of their deposit on average.</p>
              <label className="block">Liquidity (test-USDC)<input inputMode="decimal" value={seed} onChange={(e) => setSeed(e.target.value)} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 tabular-nums" /></label>
              <p className="text-xs text-stone-500">Your balance: {usdc === null ? "…" : `${fmtUsdc(usdc)} test-USDC`}</p>
              {usdc !== null && usdc < seedRaw && <><p className="text-amber-800">Not enough test-USDC.</p><FaucetButton onDone={() => setRefresh((n) => n + 1)} /></>}
              <button onClick={addSeed} disabled={tx.busy || seedRaw <= 0n || (usdc !== null && usdc < seedRaw)} className="w-full rounded-lg bg-canopy-600 px-4 py-2.5 font-medium text-white hover:bg-canopy-700 disabled:opacity-50">
                {tx.busy ? "Approve in wallet…" : "Add liquidity"}
              </button>
            </>
          )}
          {seedSig && <p className="text-canopy-700">Liquidity added. <a className="underline" href={explorerTx(seedSig)} target="_blank" rel="noreferrer">Transaction {seedSig.slice(0, 8)}…</a></p>}
          <Link className="block text-canopy-700 underline" href={`/market/${created.coverMarket.toBase58()}`}>Open the market page</Link>
        </div>
      )}
      {tx.err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">{tx.err}</p>}
    </div>
  );
}
