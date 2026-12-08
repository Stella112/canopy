"use client";
import { useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { explorerTx } from "@/lib/canopy";

/** Asks the server faucet to top the connected wallet up to 100 test-USDC (devnet, no value). */
export function FaucetButton({ onDone }: { onDone?: () => void }) {
  const { publicKey } = useWallet();
  const [s, setS] = useState<{ busy?: boolean; sig?: string; amount?: number; err?: string }>({});
  if (!publicKey) return null;
  async function go() {
    setS({ busy: true });
    try {
      const r = await fetch("/api/faucet", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ wallet: publicKey!.toBase58() }) });
      const j = await r.json();
      // 409 = wallet already holds 100+ test-USDC: nothing sent, but balances shown elsewhere may be stale, so refresh them.
      if (r.status === 409) { setS({ err: "This wallet already has 100+ test-USDC." }); onDone?.(); window.dispatchEvent(new Event("canopy:funded")); return; }
      if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
      setS({ sig: j.sig, amount: j.amount });
      onDone?.(); window.dispatchEvent(new Event("canopy:funded"));
    } catch (e) { setS({ err: e instanceof Error ? e.message : String(e) }); }
  }
  return (
    <div className="text-sm">
      <button onClick={go} disabled={s.busy} className="rounded-lg px-3 py-1.5 ring-1 ring-canopy-600 text-canopy-700 hover:bg-canopy-50 disabled:opacity-50">
        {s.busy ? "Sending test-USDC…" : "Get test-USDC (devnet, no value)"}
      </button>
      {s.sig && <p className="mt-1 text-canopy-700">Received {s.amount} test-USDC. <a className="underline" href={explorerTx(s.sig)} target="_blank" rel="noreferrer">Transaction {s.sig.slice(0, 8)}…</a></p>}
      {s.err && <p role="alert" className="mt-1 text-red-800">{s.err}</p>}
      <p className="mt-1 text-xs text-stone-500">Tops your wallet up to 100 test-USDC. You also need a little devnet SOL for fees.</p>
    </div>
  );
}
