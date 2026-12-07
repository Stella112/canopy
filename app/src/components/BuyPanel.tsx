"use client";
import { useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { FaucetButton } from "@/components/FaucetButton";
import { DemoWalletButton } from "@/components/DemoWalletButton";
import { buildBuyYesTx, explorerTx, fmtUsdc, pdasFromMarket, quoteBuyYes, tokenBalance, userAtas, type CoverMarket, type Quote } from "@/lib/canopy";

/** Quote = simulation of the exact buy transaction against the live pm-AMM. Never a formula. */
export function BuyPanel({ m, defaultAmount = 10, onBought }: { m: CoverMarket; defaultAmount?: number; onBought?: (sig: string) => void }) {
  const { connection } = useConnection();
  const { publicKey, signTransaction } = useWallet();
  const [amount, setAmount] = useState(String(defaultAmount));
  const [quote, setQuote] = useState<Quote | null>(null);
  const [usdc, setUsdc] = useState<bigint | null>(null);
  const [status, setStatus] = useState<{ kind: "idle" | "quoting" | "signing" | "sending" | "done" | "error"; msg?: string; sig?: string; quoted?: bigint; received?: bigint }>({ kind: "idle" });
  const [refresh, setRefresh] = useState(0);
  const [receipt, setReceipt] = useState<{ sig: string; quoted: bigint; received: bigint } | null>(null);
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
      try { setQuote(await quoteBuyYes(connection, publicKey, p, raw)); setStatus({ kind: "idle" }); }
      catch (e) { setStatus({ kind: "error", msg: e instanceof Error ? e.message : String(e) }); }
    }, 400);
    return () => clearTimeout(t);
  }, [connection, publicKey, raw, usdc]); // eslint-disable-line react-hooks/exhaustive-deps

  async function buy() {
    if (!publicKey || !signTransaction || !quote) return;
    try {
      setStatus({ kind: "signing" });
      const yesAta = userAtas(publicKey, p).yes;
      const yesBefore = await tokenBalance(connection, yesAta);
      const tx = buildBuyYesTx(publicKey, p, quote.payRaw, quote.minOut);
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
      tx.feePayer = publicKey; tx.recentBlockhash = blockhash;
      const signed = await signTransaction(tx);
      setStatus({ kind: "sending" });
      const sig = await connection.sendRawTransaction(signed.serialize());
      const conf = await connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
      if (conf.value.err) throw new Error(`Transaction failed on-chain: ${JSON.stringify(conf.value.err)} (${sig})`);
      const received = (await tokenBalance(connection, yesAta)) - yesBefore;
      setReceipt({ sig, quoted: quote.yesOutRaw, received });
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
            <p>You receive <span className="font-semibold tabular-nums">{fmtUsdc(quote.yesOutRaw)} YES</span> tokens.</p>
            <p>If the condition is true at expiry they pay out <span className="font-semibold tabular-nums">{fmtUsdc(quote.yesOutRaw)} test-USDC</span>; otherwise 0.</p>
            <p className="mt-1 text-stone-600">Premium: <span className="tabular-nums">{quote.pricePerDollar.toFixed(4)}</span> per 1 of payout (live AMM quote incl. slippage).</p>
          </>
        )}
      </div>
      <button onClick={buy} disabled={!quote || busy}
        className="w-full rounded-lg bg-canopy-600 px-4 py-2.5 font-medium text-white hover:bg-canopy-700 disabled:cursor-not-allowed disabled:opacity-50">
        {status.kind === "signing" ? "Approve in wallet…" : status.kind === "sending" ? "Confirming on devnet…" : "Buy cover"}
      </button>
      {receipt && (
        <div className="rounded-lg bg-canopy-50 p-3 text-sm text-canopy-700 ring-1 ring-canopy-600/20">
          <p className="font-medium">Cover bought.</p>
          <p className="tabular-nums">Quoted {fmtUsdc(receipt.quoted)} YES · received {fmtUsdc(receipt.received)} YES</p>
          <a className="underline" href={explorerTx(receipt.sig)} target="_blank" rel="noreferrer">View transaction {receipt.sig.slice(0, 8)}…</a>
        </div>
      )}
      {status.kind === "error" && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{status.msg}</p>}
    </div>
  );
}
