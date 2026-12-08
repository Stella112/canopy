"use client";
import { useEffect, useRef, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { DEMO_WALLET_NAME } from "@/lib/demoWallet";

/** One click: select the in-browser demo wallet, then fund it from the faucet (test-USDC + a little devnet SOL). */
export function DemoWalletButton({ className = "", label = "Try instantly with a demo wallet", dark = false }: { className?: string; label?: string; dark?: boolean }) {
  const { wallet, publicKey, select, connected } = useWallet();
  const [msg, setMsg] = useState<string | null>(null);
  const asked = useRef(false);
  const isDemo = wallet?.adapter.name === DEMO_WALLET_NAME;

  useEffect(() => {
    if (!asked.current || !isDemo || !publicKey) return;
    asked.current = false;
    setMsg("Funding your demo wallet…");
    fetch("/api/faucet", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ wallet: publicKey.toBase58(), sol: true }) })
      .then(async (r) => { const j = await r.json(); if (r.ok) window.dispatchEvent(new Event("canopy:funded")); setMsg(r.ok || r.status === 409 ? "Demo wallet ready: test-USDC and devnet SOL added. Devnet only, stored in this browser." : (j.error ?? `Faucet error ${r.status}`)); })
      .catch((e) => setMsg(`Faucet error: ${e instanceof Error ? e.message : String(e)}`));
  }, [isDemo, publicKey]);

  if (connected && !msg) return null;
  return (
    <div className={className}>
      {!connected && (
        <button onClick={() => { asked.current = true; select(DEMO_WALLET_NAME); }}
          className="rounded-lg bg-white px-3 py-1.5 text-sm font-medium text-canopy-700 ring-1 ring-canopy-600 hover:bg-canopy-50">
          {label}
        </button>
      )}
      {msg && <p className={`mt-1 text-xs ${dark ? "text-canopy-100" : "text-stone-600"}`} aria-live="polite">{msg}</p>}
    </div>
  );
}
