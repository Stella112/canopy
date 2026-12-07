"use client";
import { useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { buildClaimTx, explorerTx, fmtUsdc, pdasFromMarket, tokenBalance, userAtas, type CoverMarket } from "@/lib/canopy";

export function ClaimPanel({ m, refreshKey = 0 }: { m: CoverMarket; refreshKey?: number }) {
  const { connection } = useConnection();
  const { publicKey, signTransaction } = useWallet();
  const [bal, setBal] = useState<{ yes: bigint; no: bigint } | null>(null);
  const [state, setState] = useState<{ busy?: boolean; sig?: string; err?: string }>({});
  const p = pdasFromMarket(m.pmMarket);
  useEffect(() => {
    if (!publicKey) return;
    const a = userAtas(publicKey, p);
    Promise.all([tokenBalance(connection, a.yes), tokenBalance(connection, a.no)]).then(([yes, no]) => setBal({ yes, no }));
  }, [connection, publicKey, state.sig, refreshKey]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!publicKey) return null;
  if (!bal) return <p className="text-sm text-stone-500">Checking your position…</p>;
  const settled = m.status === "RESOLVED" || m.status === "ADMIN_RESOLVED";
  const winning = settled ? (m.yesWon ? bal.yes : bal.no) : 0n;
  async function claim() {
    if (!publicKey || !signTransaction) return;
    try {
      setState({ busy: true });
      const tx = buildClaimTx(publicKey, p);
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
      tx.feePayer = publicKey; tx.recentBlockhash = blockhash;
      const sig = await connection.sendRawTransaction((await signTransaction(tx)).serialize());
      const conf = await connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
      if (conf.value.err) throw new Error(`Claim failed on-chain: ${JSON.stringify(conf.value.err)} (${sig})`);
      setState({ sig });
    } catch (e) { setState({ err: e instanceof Error ? e.message : String(e) }); }
  }
  return (
    <div className="space-y-2 text-sm">
      <p>Your position: <span className="tabular-nums">{fmtUsdc(bal.yes)} YES</span> · <span className="tabular-nums">{fmtUsdc(bal.no)} NO</span></p>
      {settled && winning > 0n && (
        <button onClick={claim} disabled={state.busy}
          className="w-full rounded-lg bg-canopy-600 px-4 py-2.5 font-medium text-white hover:bg-canopy-700 disabled:opacity-50">
          {state.busy ? "Claiming…" : `Claim ${fmtUsdc(winning)} test-USDC`}
        </button>
      )}
      {settled && winning === 0n && !state.sig && <p className="text-stone-500">Nothing to claim for this wallet.</p>}
      {state.sig && <p className="text-canopy-700">Claimed. <a className="underline" href={explorerTx(state.sig)} target="_blank" rel="noreferrer">Transaction {state.sig.slice(0, 8)}…</a></p>}
      {state.err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">{state.err}</p>}
    </div>
  );
}
