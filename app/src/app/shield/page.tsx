"use client";
import { useEffect, useMemo, useState } from "react";
import { TRUSTED_KEYS, verifyReceipt, type Envelope, type Verdict } from "@/lib/shield";
import { explorerTx } from "@/lib/canopy";

function Checks({ v }: { v: Verdict }) {
  return (
    <ul className="mt-3 space-y-1 text-sm">
      {v.checks.map((c) => (
        <li key={c.name} className="flex items-start gap-2">
          <span aria-hidden className={c.pass ? "text-mint" : "text-red-700"}>{c.pass ? "✓" : "✕"}</span>
          <span className={c.pass ? "text-stone-700" : "text-red-700"}>{c.name}{c.detail ? <span className="text-stone-500"> · {c.detail}</span> : null}</span>
        </li>
      ))}
    </ul>
  );
}

function ReceiptCard({ env }: { env: Envelope }) {
  const [tampered, setTampered] = useState(false);
  const shown: Envelope = useMemo(() => {
    if (!tampered) return env;
    const b = { ...env.body };
    if (b.kind === "economy") b.publishedValue = b.publishedValue === "3.4%" ? "3.3%" : "3.4%";
    else b.outcome = b.outcome === "YES" ? "NO" : "YES";
    return { ...env, body: b };
  }, [env, tampered]);
  const v = useMemo(() => verifyReceipt(shown), [shown]);
  const b = shown.body;
  return (
    <article className="rounded-xl border border-stone-200 bg-canvas p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-wider text-stone-500">{b.kind === "economy" ? "Economic market settlement" : "Price market settlement"} · devnet</p>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${v.ok ? "bg-forest text-mint" : "bg-red-50 text-red-700"}`}>{v.ok ? "Verified" : "Verification failed"}</span>
      </div>
      <h3 className="mt-2 text-lg font-semibold">{b.question}</h3>
      <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div><dt className="text-xs text-stone-500">{b.kind === "economy" ? "Published figure" : "Pyth price"}</dt><dd className={`text-2xl font-semibold tabular-nums ${tampered && b.kind === "economy" ? "text-red-700" : ""}`}>{b.publishedValue}</dd></div>
        <div><dt className="text-xs text-stone-500">Outcome</dt><dd className={`text-2xl font-semibold ${tampered && b.kind === "price" ? "text-red-700" : ""}`}>{b.outcome}</dd></div>
        <div className="col-span-2"><dt className="text-xs text-stone-500">Source</dt><dd className="truncate text-sm">{b.source.startsWith("http") ? <a href={b.source} target="_blank" rel="noreferrer" className="text-mint underline">{new URL(b.source).hostname}</a> : b.source}</dd></div>
      </dl>
      <Checks v={v} />
      <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-stone-500">
        <a className="text-mint underline" href={explorerTx(b.settlementTx)} target="_blank" rel="noreferrer">Settlement tx {b.settlementTx.slice(0, 8)}… ↗</a>
        <span className="font-mono">receipt {v.receiptHash.slice(0, 16)}…</span>
        <span>signed {new Date(b.issuedAt).toUTCString()}</span>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => setTampered((t) => !t)} className="rounded-lg px-3 py-1.5 text-sm ring-1 ring-stone-300 hover:bg-stone-100">
          {tampered ? "Restore original" : b.kind === "economy" ? "Tamper: change the figure" : "Tamper: flip the outcome"}
        </button>
        <button type="button" onClick={() => navigator.clipboard?.writeText(JSON.stringify(shown, null, 2))} className="rounded-lg px-3 py-1.5 text-sm ring-1 ring-stone-300 hover:bg-stone-100">Copy receipt JSON</button>
      </div>
    </article>
  );
}

export default function Shield() {
  const [receipts, setReceipts] = useState<Envelope[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pasted, setPasted] = useState("");
  useEffect(() => { fetch("/shield/receipts.json").then((r) => r.json()).then(setReceipts).catch((e) => setErr(String(e))); }, []);
  let pastedVerdict: Verdict | null = null, pasteErr: string | null = null;
  if (pasted.trim()) { try { pastedVerdict = verifyReceipt(JSON.parse(pasted)); } catch { pasteErr = "Not valid receipt JSON."; } }
  return (
    <div className="space-y-12">
      <section className="pt-4 md:pt-8">
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-mint">Canopy Shield · prototype</p>
        <h1 className="mt-4 max-w-3xl text-3xl font-semibold leading-[1.05] tracking-tight lg:text-5xl">Settlement receipts you can verify, signed with post-quantum cryptography.</h1>
        <p className="mt-5 max-w-2xl text-lg text-stone-600">
          When a Canopy market settles, Shield signs a receipt of what happened (the figure, the rule, the source, the outcome and the settlement
          transaction) with ML-DSA-65, the NIST FIPS 204 signature. Anyone can check it here, in the SDK or through the MCP server. Change one character and it fails.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold">Receipts from settled devnet markets</h2>
        {err && <p className="text-sm text-red-700">Could not load receipts: {err}</p>}
        {!receipts && !err && <p className="text-sm text-stone-500">Loading…</p>}
        {receipts?.map((r) => <ReceiptCard key={r.body.receiptId} env={r} />)}
        <p className="text-xs text-stone-500">Verification runs in your browser against the public key below. No server is asked.</p>
      </section>

      <section>
        <h2 className="text-2xl font-semibold">Verify any receipt</h2>
        <textarea value={pasted} onChange={(e) => setPasted(e.target.value)} rows={6} placeholder="Paste a receipt JSON…"
          className="mt-3 w-full rounded-lg border border-stone-300 p-3 font-mono text-xs" />
        {pasteErr && <p className="text-sm text-red-700">{pasteErr}</p>}
        {pastedVerdict && <div className={`mt-2 text-sm font-medium ${pastedVerdict.ok ? "text-mint" : "text-red-700"}`}>{pastedVerdict.ok ? "Verified" : "Verification failed"}<Checks v={pastedVerdict} /></div>}
      </section>

      <section className="grid gap-8 border-t border-stone-200 pt-8 text-sm md:grid-cols-2">
        <div>
          <h2 className="text-lg font-semibold">What a valid receipt proves</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-stone-600">
            <li>It was signed by Canopy Shield&apos;s trusted key and has not been changed since.</li>
            <li>It names the exact devnet settlement transaction, which you can open and compare.</li>
          </ul>
          <h2 className="mt-5 text-lg font-semibold">What it does not prove</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-stone-600">
            <li>That the official figure is correct. Check it against the source; the attester is Canopy&apos;s key and there is no dispute window.</li>
            <li>Anything about wallets or transactions. Solana transactions, including these settlements, are still signed with Ed25519. Canopy is not quantum-resistant as a whole.</li>
            <li>On-chain authorization. Receipts are off-chain records; they are not anchored on Solana yet.</li>
          </ul>
        </div>
        <div>
          <h2 className="text-lg font-semibold">How it works</h2>
          <ul className="mt-2 space-y-1 text-stone-600">
            <li>Algorithm: ML-DSA-65 (FIPS 204) via <span className="font-mono">@noble/post-quantum</span> 0.7.1, which states it has not been independently audited.</li>
            <li>Message: receipt body as deterministic JSON (sorted keys), schema <span className="font-mono">canopy-shield/receipt/v1</span>, network and a random receipt id included.</li>
            <li>Domain separation: FIPS 204 context string <span className="font-mono">canopy-shield/receipt/v1</span>.</li>
            <li>Signing key: held offline by the operator, never in the app, the repo or the MCP server.</li>
          </ul>
          <p className="mt-4 text-xs text-stone-500">Trusted key</p>
          {TRUSTED_KEYS.map((k) => <p key={k.keyId} className="font-mono text-xs text-stone-700">{k.alg} · {k.keyId} · {k.publicKey.length / 2} bytes</p>)}
        </div>
      </section>
    </div>
  );
}
