"use client";
import { useCallback, useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import type { PublicKey } from "@solana/web3.js";
import { explorerTx } from "@/lib/canopy";
import { buildOpinionTx, fetchOpinions, type OpinionSide, type OpinionTally } from "@/lib/opinions";

/** Free YES/NO opinion (no tokens). Shown apart from prices: community sentiment is not a market price or volume. */
export function OpinionPanel({ market }: { market: PublicKey }) {
  const { connection } = useConnection();
  const { publicKey, signTransaction } = useWallet();
  const [tally, setTally] = useState<OpinionTally | null>(null);
  const [state, setState] = useState<{ busy?: OpinionSide; sig?: string; err?: string }>({});

  const load = useCallback(() => {
    fetchOpinions(connection, market, publicKey).then(setTally).catch((e) => setState((s) => ({ ...s, err: `Couldn't load opinions: ${e instanceof Error ? e.message : e}` })));
  }, [connection, market, publicKey]);
  useEffect(() => { load(); }, [load]);

  async function vote(side: OpinionSide) {
    if (!publicKey || !signTransaction) return;
    try {
      setState({ busy: side });
      const tx = await buildOpinionTx(publicKey, market, side);
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
      tx.feePayer = publicKey; tx.recentBlockhash = blockhash;
      const sig = await connection.sendRawTransaction((await signTransaction(tx)).serialize());
      const conf = await connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
      if (conf.value.err) throw new Error(`Opinion failed on-chain: ${JSON.stringify(conf.value.err)} (${sig})`);
      setState({ sig });
      load();
    } catch (e) { setState({ err: e instanceof Error ? e.message : String(e) }); }
  }

  const pct = (n: number) => (tally && tally.total ? Math.round((n / tally.total) * 100) : 0);
  return (
    <section aria-labelledby="opinion-h" className="space-y-2 text-sm">
      <h3 id="opinion-h" className="font-medium">What do you think? <span className="font-normal text-stone-500">Free, no tokens</span></h3>
      <div className="flex gap-2">
        {(["YES", "NO"] as const).map((s) => (
          <button key={s} type="button" disabled={!publicKey || !!state.busy} onClick={() => vote(s)}
            className={`flex-1 rounded-lg border px-3 py-2 font-medium disabled:opacity-50 ${tally?.mine === s ? "border-canopy-600 bg-canopy-50 text-canopy-800" : "border-stone-300 hover:bg-stone-50"}`}>
            {state.busy === s ? "Approve in wallet…" : `I think ${s}`}
          </button>
        ))}
      </div>
      {!publicKey && <p className="text-xs text-stone-500">Connect a wallet to share your view. It costs only the devnet network fee.</p>}
      <p className="text-stone-700" aria-live="polite">
        {tally === null ? "Loading community opinion…" : tally.total === 0 ? "No opinions yet. Be the first." :
          <>Community opinion: <span className="tabular-nums">{pct(tally.yes)}% YES · {pct(tally.no)}% NO</span> from {tally.total} wallet{tally.total === 1 ? "" : "s"}{tally.mine ? ` · you said ${tally.mine}` : ""}</>}
      </p>
      <p className="text-xs text-stone-500">Opinions are free on-chain notes (one per wallet, latest counts), recorded on devnet. They are not trades, not a market price and not counted as volume.</p>
      {state.sig && <p className="text-canopy-700">Opinion recorded. <a className="underline" href={explorerTx(state.sig)} target="_blank" rel="noreferrer">Transaction {state.sig.slice(0, 8)}…</a></p>}
      {state.err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">{state.err}</p>}
    </section>
  );
}
