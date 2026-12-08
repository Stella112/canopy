/**
 * Canopy Shield: post-quantum signed settlement receipts (prototype, devnet).
 *
 * - Signature: ML-DSA-65 (FIPS 204) via @noble/post-quantum 0.7.1, with a FIPS 204 context string for domain separation.
 * - Message: deterministic JSON (keys sorted recursively, no whitespace) of the receipt body, schema "canopy-shield/receipt/v1".
 * - Trust: verification only accepts public keys listed in config/shield.json (keyId = first 16 bytes of sha256(publicKey), hex).
 *
 * What a valid receipt proves: the body was signed by the holder of a trusted Canopy Shield key and has not been altered since.
 * It does NOT prove the economic figure or price is correct, and it is not on-chain authorization: the settlement itself
 * happened on Solana with ordinary Ed25519 signatures.
 */
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { sha256 } from "@noble/hashes/sha2.js";
import shieldCfg from "@/config/shield.json";

export const SCHEMA = "canopy-shield/receipt/v1";
export const CONTEXT = new TextEncoder().encode("canopy-shield/receipt/v1");
export const ALG = "ML-DSA-65";

export interface ReceiptBody {
  schema: typeof SCHEMA;
  network: "solana-devnet";
  kind: "economy" | "price";
  market: string; // pm-AMM market address
  canopyMarket: string; // canopy_economy / canopy_cover account
  question: string;
  rule: string;
  source: string; // official source URL or "Pyth <feed>"
  publishedValue: string; // attested figure or Pyth price
  evidenceHash: string | null; // on-chain evidence hash (economy) or null
  outcome: "YES" | "NO";
  settlementTx: string;
  settledAt: string; // ISO time of the on-chain settlement data
  issuedAt: string;
  receiptId: string; // random nonce, hex
}

export interface Envelope { body: ReceiptBody; alg: typeof ALG; keyId: string; signature: string }

export interface TrustedKey { keyId: string; alg: string; publicKey: string; note?: string }
export const TRUSTED_KEYS: TrustedKey[] = (shieldCfg as { keys: TrustedKey[] }).keys;

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const unhex = (h: string) => {
  if (!/^([0-9a-f]{2})*$/i.test(h)) throw new Error("bad hex");
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return out;
};

/** Deterministic serialization: recursively sorted keys, JSON with no whitespace. */
export function canonical(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o).sort().filter((k) => o[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`).join(",")}}`;
}

export const bodyBytes = (b: ReceiptBody) => new TextEncoder().encode(canonical(b));
export const receiptHash = (b: ReceiptBody) => hex(sha256(bodyBytes(b)));
export const keyIdOf = (publicKey: Uint8Array) => hex(sha256(publicKey).subarray(0, 16));

/** Sign (server/script side only; the secret key never reaches the app or MCP clients). */
export function signReceipt(body: ReceiptBody, secretKey: Uint8Array, publicKey: Uint8Array): Envelope {
  const sig = ml_dsa65.sign(bodyBytes(body), secretKey, { context: CONTEXT });
  return { body, alg: ALG, keyId: keyIdOf(publicKey), signature: hex(sig) };
}

export interface Verdict { ok: boolean; checks: { name: string; pass: boolean; detail?: string }[]; receiptHash: string }

/** Verify against the trusted key list only. Unknown keys, wrong schema/network/alg, or any altered byte → ok=false. */
export function verifyReceipt(env: Envelope, trusted: TrustedKey[] = TRUSTED_KEYS): Verdict {
  const checks: Verdict["checks"] = [];
  const add = (name: string, pass: boolean, detail?: string) => checks.push({ name, pass, detail });
  add("Schema is canopy-shield/receipt/v1", env?.body?.schema === SCHEMA);
  add("Network is solana-devnet", env?.body?.network === "solana-devnet");
  add("Algorithm is ML-DSA-65", env?.alg === ALG);
  const key = trusted.find((k) => k.keyId === env?.keyId && k.alg === ALG);
  add("Signed by a trusted Canopy Shield key", !!key, key ? `key ${key.keyId}` : `unknown key ${env?.keyId}`);
  let sigOk = false;
  if (key) {
    try {
      const pk = unhex(key.publicKey);
      sigOk = keyIdOf(pk) === key.keyId && ml_dsa65.verify(unhex(env.signature), bodyBytes(env.body), pk, { context: CONTEXT });
    } catch { sigOk = false; }
  }
  add("ML-DSA-65 signature matches the receipt", sigOk);
  let h = "";
  try { h = receiptHash(env.body); } catch { /* malformed body */ }
  return { ok: checks.every((c) => c.pass), checks, receiptHash: h };
}

export { hex, unhex };
