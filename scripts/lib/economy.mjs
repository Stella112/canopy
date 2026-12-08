// canopy_economy client (programs/canopy_economy/src/lib.rs). Hand-encoded Anchor instructions, like lib/canopy.mjs.
import { PublicKey, TransactionInstruction } from "@solana/web3.js";
import { CFG, PM, METAPLEX, SystemProgram, TOKEN_PROGRAM_ID, SYSVAR_RENT_PUBKEY, pda, disc, accDisc, u8, u16, i64, str, meta, marketPdas } from "./canopy.mjs";

export const ECON = new PublicKey(CFG.economyProgram);
export const econAuthority = () => pda([Buffer.from("economy_authority")], ECON);
export const econConfig = () => pda([Buffer.from("config")], ECON);
export const econMarketPda = (market) => pda([Buffer.from("econ"), market.toBuffer()], ECON);
export const ECON_STATUS = ["OPEN", "RESOLVED", "UNRESOLVED"];

export function ixEconInit(admin, attester) {
  return new TransactionInstruction({
    programId: ECON,
    keys: [meta(admin, true, true), meta(econConfig(), true), meta(SystemProgram.programId)],
    data: Buffer.concat([disc("initialize_config"), attester.toBuffer()]),
  });
}

/** a: { marketId, closeTs, name, initialPriceBps, country "NG", indicator, period, comparator 0|1, threshold (scaled int), decimals, sourceUrl, resolveDeadline, label } */
export function ixEconCreate(creator, collateralMint, a) {
  const p = marketPdas(a.marketId);
  const keys = [
    meta(creator, true, true), meta(econMarketPda(p.market), true), meta(econAuthority(), true),
    meta(p.market, true), meta(collateralMint), meta(p.yesMint, true), meta(p.noMint, true), meta(p.vault, true),
    meta(p.poolYes, true), meta(p.poolNo, true), meta(p.yesMeta, true), meta(p.noMeta, true), meta(METAPLEX),
    meta(SystemProgram.programId), meta(TOKEN_PROGRAM_ID), meta(SYSVAR_RENT_PUBKEY), meta(PM),
  ];
  const data = Buffer.concat([
    disc("create_economy_market"), p.idLe, i64(a.closeTs), str(a.name), u16(a.initialPriceBps),
    Buffer.from(a.country, "ascii"), str(a.indicator), str(a.period), u8(a.comparator), i64(a.threshold), u8(a.decimals),
    str(a.sourceUrl), i64(a.resolveDeadline), str(a.label),
  ]);
  return { ix: new TransactionInstruction({ programId: ECON, keys, data }), pdas: p };
}

export function ixEconAttest(attester, market, value, evidenceUrl, evidenceHash32) {
  return new TransactionInstruction({
    programId: ECON,
    keys: [meta(attester, false, true), meta(econConfig()), meta(econMarketPda(market), true), meta(econAuthority()), meta(market, true), meta(PM)],
    data: Buffer.concat([disc("attest_and_resolve"), i64(value), str(evidenceUrl), Buffer.from(evidenceHash32)]),
  });
}

export function ixEconMarkUnresolved(econMarket) {
  return new TransactionInstruction({ programId: ECON, keys: [meta(econMarket, true)], data: disc("mark_unresolved") });
}

export function decodeEconMarket(d) {
  if (Buffer.compare(d.subarray(0, 8), accDisc("EconMarket")) !== 0) return null;
  let o = 8;
  const pk = () => { const v = new PublicKey(d.subarray(o, o + 32)); o += 32; return v; };
  const s = () => { const l = d.readUInt32LE(o); o += 4; const v = d.subarray(o, o + l).toString("utf8"); o += l; return v; };
  const pmMarket = pk(), creator = pk();
  const country = d.subarray(o, o + 2).toString("ascii"); o += 2;
  const indicator = s(), period = s();
  const comparator = d[o]; o += 1;
  const threshold = d.readBigInt64LE(o); o += 8;
  const decimals = d[o]; o += 1;
  const closeTs = Number(d.readBigInt64LE(o)); o += 8;
  const resolveDeadline = Number(d.readBigInt64LE(o)); o += 8;
  const sourceUrl = s();
  const status = d[o]; o += 1;
  const yesWon = d[o] === 1; o += 1;
  const attestedValue = d.readBigInt64LE(o); o += 8;
  const attestedAt = Number(d.readBigInt64LE(o)); o += 8;
  const evidenceUrl = s();
  const evidenceHash = d.subarray(o, o + 32).toString("hex"); o += 32;
  const label = s();
  return { pmMarket, creator, country, indicator, period, comparator, threshold, decimals, closeTs, resolveDeadline, sourceUrl,
    status: ECON_STATUS[status] ?? String(status), yesWon, attestedValue, attestedAt, evidenceUrl, evidenceHash, label };
}
