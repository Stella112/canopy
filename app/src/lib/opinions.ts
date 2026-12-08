import { Connection, PublicKey, SystemProgram, Transaction } from "@solana/web3.js";

/**
 * Canopy Opinions: a free YES/NO view on a market, recorded on devnet without buying tokens and without a backend.
 * An opinion is a 0-lamport self-transfer that carries two read-only "reference" keys (the Solana Pay pattern):
 * the market's opinion marker for the chosen side. Tally = signers of transactions that reference each marker;
 * a wallet counts once, its latest opinion wins. The only cost is the devnet network fee.
 * Opinions are community sentiment. They are never mixed with outcome prices or trading volume.
 */
export type OpinionSide = "YES" | "NO";

export const opinionMarker = (market: PublicKey, side: OpinionSide) =>
  PublicKey.createWithSeed(market, `canopy-opinion-${side.toLowerCase()}`, SystemProgram.programId);

export async function buildOpinionTx(owner: PublicKey, market: PublicKey, side: OpinionSide): Promise<Transaction> {
  const ix = SystemProgram.transfer({ fromPubkey: owner, toPubkey: owner, lamports: 0 });
  ix.keys.push({ pubkey: await opinionMarker(market, side), isSigner: false, isWritable: false });
  return new Transaction().add(ix);
}

export interface OpinionTally { yes: number; no: number; total: number; mine: OpinionSide | null }

export async function fetchOpinions(conn: Connection, market: PublicKey, me?: PublicKey | null): Promise<OpinionTally> {
  const latest = new Map<string, { side: OpinionSide; t: number }>();
  for (const side of ["YES", "NO"] as const) {
    const sigs = (await conn.getSignaturesForAddress(await opinionMarker(market, side), { limit: 200 }, "confirmed")).filter((s) => !s.err);
    for (let i = 0; i < sigs.length; i += 50) {
      const txs = await conn.getParsedTransactions(sigs.slice(i, i + 50).map((s) => s.signature), { maxSupportedTransactionVersion: 0, commitment: "confirmed" });
      txs.forEach((tx, j) => {
        const signer = tx?.transaction.message.accountKeys.find((k) => k.signer)?.pubkey.toBase58();
        if (!signer) return;
        const t = tx?.blockTime ?? sigs[i + j].blockTime ?? 0;
        const prev = latest.get(signer);
        if (!prev || t > prev.t) latest.set(signer, { side, t });
      });
    }
  }
  let yes = 0, no = 0;
  for (const v of latest.values()) v.side === "YES" ? yes++ : no++;
  return { yes, no, total: yes + no, mine: me ? latest.get(me.toBase58())?.side ?? null : null };
}
