// canopy_economy reader (programs/canopy_economy/src/lib.rs). Markets on official statistics, resolved by an attested
// published figure under a rule stored on-chain. Buy/claim go straight to the pm-AMM like Cover markets.
import { Connection, PublicKey } from "@solana/web3.js";
import { CFG, bs58encode, type CoverMarket, type Status } from "@/lib/canopy";
import countries from "@/config/countries.json";

export const ECON = new PublicKey((CFG as unknown as { economyProgram: string }).economyProgram);
/** sha256("account:EconMarket")[0..8], computed with node crypto on 8 Dec. */
const ECON_DISC = Buffer.from([183, 208, 97, 112, 147, 147, 32, 76]);
const ECON_STATUS = ["OPEN", "RESOLVED", "UNRESOLVED"] as const;

export interface EconMarket {
  address: PublicKey;
  pmMarket: PublicKey;
  creator: PublicKey;
  country: string;
  indicator: string;
  period: string;
  comparator: 0 | 1;
  threshold: bigint;
  decimals: number;
  closeTs: number;
  resolveDeadline: number;
  sourceUrl: string;
  status: (typeof ECON_STATUS)[number];
  yesWon: boolean;
  attestedValue: bigint;
  attestedAt: number;
  evidenceUrl: string;
  evidenceHash: string;
  label: string;
}

export function decodeEconMarket(address: PublicKey, d: Buffer): EconMarket | null {
  if (Buffer.compare(d.subarray(0, 8), ECON_DISC) !== 0) return null;
  let o = 8;
  const pk = () => { const v = new PublicKey(d.subarray(o, o + 32)); o += 32; return v; };
  const s = () => { const l = d.readUInt32LE(o); o += 4; const v = d.subarray(o, o + l).toString("utf8"); o += l; return v; };
  const pmMarket = pk(), creator = pk();
  const country = d.subarray(o, o + 2).toString("ascii"); o += 2;
  const indicator = s(), period = s();
  const comparator = d[o] as 0 | 1; o += 1;
  const threshold = d.readBigInt64LE(o); o += 8;
  const decimals = d[o]; o += 1;
  const closeTs = Number(d.readBigInt64LE(o)); o += 8;
  const resolveDeadline = Number(d.readBigInt64LE(o)); o += 8;
  const sourceUrl = s();
  const status = ECON_STATUS[d[o]] ?? "OPEN"; o += 1;
  const yesWon = d[o] === 1; o += 1;
  const attestedValue = d.readBigInt64LE(o); o += 8;
  const attestedAt = Number(d.readBigInt64LE(o)); o += 8;
  const evidenceUrl = s();
  const evidenceHash = d.subarray(o, o + 32).toString("hex"); o += 32;
  const label = s();
  return { address, pmMarket, creator, country, indicator, period, comparator, threshold, decimals, closeTs, resolveDeadline,
    sourceUrl, status, yesWon, attestedValue, attestedAt, evidenceUrl, evidenceHash, label };
}

export async function fetchEconMarkets(conn: Connection): Promise<EconMarket[]> {
  const accs = await conn.getProgramAccounts(ECON, { filters: [{ memcmp: { offset: 0, bytes: bs58encode(ECON_DISC) } }] });
  return accs.map((a) => decodeEconMarket(a.pubkey, a.account.data as Buffer)).filter((x): x is EconMarket => !!x);
}

export const fmtScaled = (v: bigint, dec: number) => {
  const neg = v < 0n; const a = neg ? -v : v; const s = a.toString().padStart(dec + 1, "0");
  return (neg ? "-" : "") + (dec ? `${s.slice(0, -dec)}.${s.slice(-dec)}` : s);
};
export const countryName = (code: string) => countries.countries.find((c) => c.code === code)?.name ?? code;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "2026-10" → "October 2026"; other period strings are shown as stored. */
export const fmtPeriod = (p: string) => { const m = /^(\d{4})-(\d{2})$/.exec(p); return m && +m[2] >= 1 && +m[2] <= 12 ? `${MONTHS[+m[2] - 1]} ${m[1]}` : p; };
/** Rates and changes are percentages; everything else is shown as a plain number. */
export const econUnit = (e: EconMarket) => (/cpi|inflation|rate|change|%/i.test(e.indicator) ? "%" : "");
export const fmtEcon = (e: EconMarket, v: bigint) => `${fmtScaled(v, e.decimals)}${econUnit(e)}`;
const shortName = (c: string) => (c === "GB" ? "the UK" : c === "US" ? "the US" : countryName(c));
export const econQuestion = (e: EconMarket) =>
  `Will ${shortName(e.country)}'s ${e.indicator} for ${fmtPeriod(e.period)} be ${e.comparator === 1 ? "above" : "below"} ${fmtEcon(e, e.threshold)}?`;
export const econCondition = (e: EconMarket) =>
  `the official ${countryName(e.country)} ${e.indicator} for ${fmtPeriod(e.period)} is ${e.comparator === 1 ? "above" : "below"} ${fmtEcon(e, e.threshold)}`;

/** Shape an economy market like a Cover market so the existing pm-AMM buy/claim panels can trade it. */
export function asCover(e: EconMarket): CoverMarket {
  const status: Status = e.status === "RESOLVED" ? "RESOLVED" : e.status === "UNRESOLVED" ? "UNRESOLVED" : "OPEN";
  return {
    address: e.address, pmMarket: e.pmMarket, feedId: "", comparator: e.comparator, strike: e.threshold, expo: -e.decimals,
    expiry: e.closeTs, windowSecs: 0, maxConfBps: 0, status, yesWon: e.yesWon, resolvedPrice: e.attestedValue,
    resolvedConf: 0n, resolvedPublishTime: e.attestedAt, label: e.label,
  };
}
