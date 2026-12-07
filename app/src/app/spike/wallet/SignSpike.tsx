"use client";
import { useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { LAMPORTS_PER_SOL, SystemProgram, Transaction } from "@solana/web3.js";

// S5 spike: sign + send a 1-lamport self-transfer on devnet from the browser wallet.
export function SignSpike() {
  const { connection } = useConnection();
  const { publicKey, signTransaction } = useWallet();
  const [log, setLog] = useState<string[]>([]);
  const add = (s: string) => setLog((l) => [...l, `${new Date().toISOString()} ${s}`]);

  async function balance() {
    if (!publicKey) return;
    const lamports = await connection.getBalance(publicKey, "confirmed");
    add(`balance ${publicKey.toBase58()}: ${lamports / LAMPORTS_PER_SOL} SOL (devnet)`);
  }

  async function signAndSend() {
    if (!publicKey || !signTransaction) return add("connect a wallet first");
    try {
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
      const tx = new Transaction({ feePayer: publicKey, blockhash, lastValidBlockHeight }).add(
        SystemProgram.transfer({ fromPubkey: publicKey, toPubkey: publicKey, lamports: 1 }),
      );
      const signed = await signTransaction(tx);
      add("signed by wallet");
      const sig = await connection.sendRawTransaction(signed.serialize());
      add(`sent: ${sig}`);
      await connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
      add(`CONFIRMED on devnet: https://explorer.solana.com/tx/${sig}?cluster=devnet`);
    } catch (e) {
      add(`ERROR: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return (
    <div>
      <WalletMultiButton />
      <div style={{ marginTop: 16, display: "flex", gap: 8 }}>
        <button onClick={balance} disabled={!publicKey}>Check devnet balance</button>
        <button onClick={signAndSend} disabled={!publicKey}>Sign &amp; send 1-lamport self-transfer</button>
      </div>
      <pre data-testid="log" style={{ marginTop: 16, whiteSpace: "pre-wrap", background: "#f4f4f4", padding: 12 }}>
        {log.join("\n") || "(no actions yet)"}
      </pre>
    </div>
  );
}
