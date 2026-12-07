import { explorerTx } from "@/lib/canopy";
export function TxStatus({ busy, label, sig, err }: { busy: boolean; label?: string; sig?: string; err?: string }) {
  if (busy) return <p className="text-sm text-stone-500" aria-live="polite">{label}: approve in wallet / confirming on devnet…</p>;
  if (err) return <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{label ? `${label}: ` : ""}{err}</p>;
  if (sig) return <p className="text-sm text-canopy-700">{label} confirmed. <a className="underline" href={explorerTx(sig)} target="_blank" rel="noreferrer">Transaction {sig.slice(0, 8)}…</a></p>;
  return null;
}
