"use client";
import { useCallback, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import type { Transaction } from "@solana/web3.js";

/** Sign with the connected wallet, send, confirm; surfaces on-chain errors (never swallowed). */
export function useSendTx() {
  const { connection } = useConnection();
  const { publicKey, signTransaction } = useWallet();
  const [state, setState] = useState<{ busy: boolean; label?: string; sig?: string; err?: string }>({ busy: false });
  const send = useCallback(async (tx: Transaction, label: string) => {
    if (!publicKey || !signTransaction) { setState({ busy: false, err: "Connect a wallet first." }); return null; }
    try {
      setState({ busy: true, label });
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
      tx.feePayer = publicKey; tx.recentBlockhash = blockhash;
      const sim = await connection.simulateTransaction(tx);
      if (sim.value.err) {
        const why = (sim.value.logs ?? []).find((l) => l.includes("Error Message")) ?? (sim.value.logs ?? []).find((l) => l.includes("Error")) ?? JSON.stringify(sim.value.err);
        throw new Error(why.replace(/^Program log: /, ""));
      }
      const signed = await signTransaction(tx);
      const sig = await connection.sendRawTransaction(signed.serialize());
      const conf = await connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
      if (conf.value.err) throw new Error(`${label} failed on-chain: ${JSON.stringify(conf.value.err)} (${sig})`);
      setState({ busy: false, label, sig });
      return sig;
    } catch (e) {
      setState({ busy: false, label, err: e instanceof Error ? e.message : String(e) });
      return null;
    }
  }, [connection, publicKey, signTransaction]);
  return { send, ...state, clear: () => setState({ busy: false }) };
}
