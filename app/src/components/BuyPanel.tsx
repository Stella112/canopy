"use client";
import { useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { FaucetButton } from "@/components/FaucetButton";
import { DemoWalletButton } from "@/components/DemoWalletButton";
import { buildBuyTx, comparatorWord, explorerTx, fmtPrice, fmtUsdc, pdasFromMarket, quoteBuy, tokenBalance, userAtas, type CoverMarket, type Quote, type Side } from "@/lib/canopy";
import { cents, useSidePrices } from "@/components/useCanopy";

/** Quote = simulation of the exact buy transaction against the live pm-AMM. Never a formula. */
/** `twoSided` shows a YES/NO switch (market page); Protect and Perps sell cover, which is always YES. */
export function BuyPanel({ m, defaultAmount = 10, onBought, twoSided = false, condition }: { m: CoverMarket; defaultAmount?: number; onBought?: (sig: string) => void; twoSided?: boolean; condition?: string }) {
  const [side, setSide] = useState<Side>("YES");
  const prices = useSidePrices(twoSided ? m : null);
  const cond = condition ?? `${m.feed?.label ?? "the price"} is ${comparatorWord(m.comparator)} ${fmtPrice(m.strike, m.expo)} at expiry`;
  const { connection } = useConnection();
  const { publicKey, signTransaction } = useWallet();
  const [amount, setAmount] = useState(String(defaultAmount));
  const [quote, setQuote] = useState<Quote | null>(null);
  const [usdc, setUsdc] = useState<bigint | null>(null);
  const [status, setStatus] = useState<{ kind: "idle" | "quoting" | "signing" | "sending" | "done" | "error"; msg?: string; sig?: string; quoted?: bigint; received?: bigint }>({ kind: "idle" });
  const [refresh, setRefresh] = useState(0);
  const [receipt, setReceipt] = useState<{ sig: string; side: Side; quoted: bigint; received: bigint } | null>(null);
  const p = pdasFromMarket(m.pmMarket);
  const raw = (() => { const v = Number(amount); return Number.isFinite(v) && v > 0 ? BigInt(Math.round(v * 1e6)) : 0n; })();

  useEffect(() => {
    const bump = () => { setRefresh((n) => n + 1); setStatus({ kind: "idle" }); };
    window.addEventListener("canopy:funded", bump);
    return () => window.removeEventListener("canopy:funded", bump);
  }, []);

  useEffect(() => {
    if (!publicKey) return;
    tokenBalance(connection, userAtas(publicKey, p).collateral).then(setUsdc).catch(() => setUsdc(null));
  }, [connection, publicKey, status.kind, refresh]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setQuote(null);
    if (!publicKey || raw === 0n) return;
    if (usdc !== null && raw > usdc) { setStatus({ kind: "error", msg: "Amount exceeds your test-USDC balance." }); return; }
    const t = setTimeout(async () => {
      setStatus({ kind: "quoting" });
      try { setQuote(await quoteBuy(connection, publicKey, p, side, raw)); setStatus({ kind: "idle" }); }
      catch (e) { setStatus({ kind: "error", msg: e instanceof Error ? e.message : String(e) }); }
    }, 400);
    return () => clearTimeout(t);
  }, [connection, publicKey, raw, usdc, side]); // eslint-disable-line react-hooks/exhaustive-deps

  async function buy() {
    if (!publicKey || !signTransaction || !quote) return;
    try {
      setStatus({ kind: "signing" });
      const ata = quote.side === "YES" ? userAtas(publicKey, p).yes : userAtas(publicKey, p).no;
      const before = await tokenBalance(connection, ata);
      const tx = buildBuyTx(publicKey, p, quote.side, quote.payRaw, quote.minOut);
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
      tx.feePayer = publicKey; tx.recentBlockhash = blockhash;
      const signed = await signTransaction(tx);
      setStatus({ kind: "sending" });
      const sig = await connection.sendRawTransaction(signed.serialize());
      const conf = await connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
      if (conf.value.err) throw new Error(`Transaction failed on-chain: ${JSON.stringify(conf.value.err)} (${sig})`);
      const received = (await tokenBalance(connection, ata)) - before;
      setReceipt({ sig, side: quote.side, quoted: quote.outRaw, received });
      setStatus({ kind: "done", sig });
      onBought?.(sig);
    } catch (e) {
      setStatus({ kind: "error", msg: e instanceof Error ? e.message : String(e) });
    }
  }

  if (!publicKey) return (
    <div className="space-y-2 rounded-lg bg-stone-100 p-4 text-sm text-stone-600">
      <p>Connect a wallet (set to Devnet) to get a live quote — or try it with no install:</p>
      <DemoWalletButton />
    </div>
  );
  const busy = status.kind === "quoting" || status.kind === "signing" || status.kind === "sending";
  return (
    <div className="space-y-3">
      {twoSided && (
        <div role="radiogroup" aria-label="Side" className="grid grid-cols-2 gap-2">
          {(["YES", "NO"] as const).map((s) => (
            <button key={s} type="button" role="radio" aria-checked={side === s} onClick={() => { setSide(s); setReceipt(null); }}
              className={`rounded-lg px-3 py-2.5 text-left ring-1 transition ${side === s
                ? s === "YES" ? "bg-canopy-600 text-white ring-canopy-600" : "bg-stone-800 text-white ring-stone-800"
                : "bg-white text-stone-800 ring-stone-300 hover:bg-stone-50"}`}>
              <span className="block text-sm font-semibold">{s} {prices ? cents(s === "YES" ? prices.yes : prices.no) : ""}</span>
              <span className={`block text-xs ${side === s ? "text-white/80" : "text-stone-500"}`}>{s === "YES" ? "Pays if true" : "Pays if false"}</span>
            </button>
          ))}
        </div>
      )}
      <label className="block text-sm font-medium">
        You pay (test-USDC)
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)}
          className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-lg tabular-nums focus:border-canopy-600 focus:outline-none" />
      </label>
      <p className="text-xs text-stone-500">Your balance: {usdc === null ? "…" : `${fmtUsdc(usdc)} test-USDC`}</p>
      {usdc !== null && usdc < 100_000_000n && <FaucetButton onDone={() => { setRefresh((n) => n + 1); setStatus({ kind: "idle" }); }} />}
      <div className="rounded-lg bg-canopy-50 p-3 text-sm" aria-live="polite">
        {status.kind === "quoting" && <p className="text-stone-500">Getting a live quote from the pm-AMM…</p>}
        {quote && (
          <>
            <p>You receive <span className="font-semibold tabular-nums">{fmtUsdc(quote.outRaw)} {quote.side}</span> tokens.</p>
            <p>If {quote.side === "YES" ? cond : <>it is <span className="font-medium">not</span> true that {cond}</>}, they pay out <span className="font-semibold tabular-nums">{fmtUsdc(quote.outRaw)} test-USDC</span>; otherwise 0.</p>
            <p className="mt-1 text-stone-600">Premium: <span className="tabular-nums">{quote.pricePerDollar.toFixed(4)}</span> per 1 of payout (live AMM quote incl. slippage).</p>
          </>
        )}
      </div>
      <button onClick={buy} disabled={!quote || busy}
        className="w-full rounded-lg bg-canopy-600 px-4 py-2.5 font-medium text-white hover:bg-canopy-700 disabled:cursor-not-allowed disabled:opacity-50">
        {status.kind === "signing" ? "Approve in wallet…" : status.kind === "sending" ? "Confirming on devnet…" : !twoSided ? "Buy cover" : `Buy ${side}`}
      </button>
      {receipt && (
        <div className="rounded-lg bg-canopy-50 p-3 text-sm text-canopy-700 ring-1 ring-canopy-600/20">
          <p className="font-medium">{receipt.side === "YES" ? "YES bought (cover)." : "NO bought."}</p>
          <p className="tabular-nums">Quoted {fmtUsdc(receipt.quoted)} {receipt.side} · received {fmtUsdc(receipt.received)} {receipt.side}</p>
          <a className="underline" href={explorerTx(receipt.sig)} target="_blank" rel="noreferrer">View transaction {receipt.sig.slice(0, 8)}…</a>
        </div>
      )}
      {status.kind === "error" && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{status.msg}</p>}
    </div>
  );
}
