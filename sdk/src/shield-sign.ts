/**
 * Canopy Shield signer (operator-only CLI). Builds receipts from markets that actually settled on devnet and signs them
 * with ML-DSA-65. The 32-byte seed lives OUTSIDE the repo (default ~/.canopy/shield-seed.hex, override SHIELD_SEED_FILE);
 * it is never printed. Usage:
 *   node dist/shield-sign.mjs --init                 # create the seed (once), print the public key entry for config/shield.json
 *   node dist/shield-sign.mjs --pubkey               # print the public key entry again
 *   node dist/shield-sign.mjs <pmMarket>...          # sign receipts → app/public/shield/receipts.json
 */
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Connection, PublicKey } from "@solana/web3.js";
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { RPC_URL, fetchCoverMarkets, ruleText, toNum } from "@/lib/canopy";
import { econCondition, econQuestion, fetchEconMarkets, fmtEcon } from "@/lib/economy";
import { question as coverQuestion } from "@/lib/marketSummary";
import { SCHEMA, hex, keyIdOf, receiptHash, signReceipt, verifyReceipt, type Envelope, type ReceiptBody } from "@/lib/shield";

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, "../../app/public/shield/receipts.json");
const SEED_FILE = process.env.SHIELD_SEED_FILE ?? path.join(homedir(), ".canopy", "shield-seed.hex");

function keys() {
  if (!existsSync(SEED_FILE)) throw new Error(`No seed at ${SEED_FILE}. Run with --init first.`);
  const seed = Uint8Array.from(Buffer.from(readFileSync(SEED_FILE, "utf8").trim(), "hex"));
  if (seed.length !== 32) throw new Error("Seed must be 32 bytes hex");
  return ml_dsa65.keygen(seed);
}
const pubEntry = (pk: Uint8Array) => ({ keyId: keyIdOf(pk), alg: "ML-DSA-65", publicKey: hex(pk), note: "Canopy Shield devnet receipt key (prototype)" });

async function settlementTx(conn: Connection, account: PublicKey, kind: "economy" | "price") {
  const want = kind === "economy" ? /Instruction: (Attest|Resolve)/i : /Instruction: Resolve/i;
  const sigs = (await conn.getSignaturesForAddress(account, { limit: 50 })).filter((s) => !s.err);
  for (const s of sigs) {
    const t = await conn.getTransaction(s.signature, { maxSupportedTransactionVersion: 0, commitment: "confirmed" });
    if (t?.meta?.logMessages?.some((l) => want.test(l))) return s.signature;
  }
  throw new Error(`No settlement transaction found for ${account.toBase58()}`);
}

async function build(conn: Connection, pm: string): Promise<ReceiptBody> {
  const pk = new PublicKey(pm);
  const nonce = hex(randomBytes(16));
  const econ = (await fetchEconMarkets(conn)).find((e) => e.pmMarket.equals(pk));
  if (econ) {
    if (econ.status !== "RESOLVED") throw new Error(`${pm} is not settled (${econ.status})`);
    return {
      schema: SCHEMA, network: "solana-devnet", kind: "economy", market: pm, canopyMarket: econ.address.toBase58(),
      question: econQuestion(econ), rule: `YES if ${econCondition(econ)}, otherwise NO. Applied on-chain by canopy_economy to the figure submitted by Canopy's attester.`,
      source: econ.sourceUrl, publishedValue: fmtEcon(econ, econ.attestedValue), evidenceHash: econ.evidenceHash,
      outcome: econ.yesWon ? "YES" : "NO", settlementTx: await settlementTx(conn, econ.address, "economy"),
      settledAt: new Date(econ.attestedAt * 1000).toISOString(), issuedAt: new Date().toISOString(), receiptId: nonce,
    };
  }
  const m = (await fetchCoverMarkets(conn)).find((x) => x.pmMarket.equals(pk) || x.address.equals(pk));
  if (!m) throw new Error(`${pm} is not a Canopy market`);
  if (m.status !== "RESOLVED") throw new Error(`${pm} is not settled (${m.status})`);
  return {
    schema: SCHEMA, network: "solana-devnet", kind: "price", market: m.pmMarket.toBase58(), canopyMarket: m.address.toBase58(),
    question: coverQuestion(m), rule: ruleText(m), source: `Pyth ${m.feed?.label ?? m.feedId}`,
    publishedValue: String(toNum(m.resolvedPrice, m.expo)), evidenceHash: null, outcome: m.yesWon ? "YES" : "NO",
    settlementTx: await settlementTx(conn, m.address, "price"), settledAt: new Date(m.resolvedPublishTime * 1000).toISOString(),
    issuedAt: new Date().toISOString(), receiptId: nonce,
  };
}

const args = process.argv.slice(2);
if (args[0] === "--init") {
  if (existsSync(SEED_FILE)) throw new Error(`Seed already exists at ${SEED_FILE}`);
  mkdirSync(path.dirname(SEED_FILE), { recursive: true });
  writeFileSync(SEED_FILE, Buffer.from(randomBytes(32)).toString("hex"), { mode: 0o600 });
  console.log(JSON.stringify(pubEntry(keys().publicKey)));
} else if (args[0] === "--pubkey") {
  console.log(JSON.stringify(pubEntry(keys().publicKey)));
} else {
  const { secretKey, publicKey } = keys();
  const conn = new Connection(process.env.CANOPY_RPC_URL ?? RPC_URL, "confirmed");
  const out: Envelope[] = [];
  for (const pm of args) {
    const env = signReceipt(await build(conn, pm), secretKey, publicKey);
    const v = verifyReceipt(env);
    console.log(`${pm}: ${env.body.outcome} ${env.body.publishedValue} tx ${env.body.settlementTx.slice(0, 10)}… hash ${receiptHash(env.body).slice(0, 16)}… verify=${v.ok}`);
    out.push(env);
  }
  mkdirSync(path.dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(out, null, 2));
  console.log(`wrote ${out.length} receipts → ${OUT}`);
}
