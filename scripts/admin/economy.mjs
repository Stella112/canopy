// canopy_economy admin CLI (devnet). Never invents a figure: `attest` takes the value and evidence URL you pass.
// Usage (VPS):
//   ADMIN_KEYPAIR=../deployer.json node scripts/admin/economy.mjs init [--attester <pubkey>]
//   ADMIN_KEYPAIR=../deployer.json node scripts/admin/economy.mjs create --country NG --indicator "Headline CPI y/y" --period 2026-11 \
//       --cmp ABOVE --threshold 15.25 --decimals 2 --source https://nigerianstat.gov.ng/ --close 2026-12-15T10:00:00Z \
//       --deadline 2027-01-31T00:00:00Z --seed 100 [--open-bps 5000] [--label "NG CPI Nov > 15.25%"]
//   ADMIN_KEYPAIR=../deployer.json node scripts/admin/economy.mjs attest --market <pmMarket> --value 15.10 --decimals 2 --evidence <https url>
//   node scripts/admin/economy.mjs list
import crypto from "node:crypto";
import { PublicKey } from "@solana/web3.js";
import { getOrCreateAssociatedTokenAccount, createAssociatedTokenAccountIdempotentInstruction, mintTo } from "@solana/spl-token";
import { CFG, connection, loadKeypair, log, send, userAtas, ixDepositLiquidity, accDisc } from "../lib/canopy.mjs";
import { ECON, econConfig, ixEconInit, ixEconCreate, ixEconAttest, decodeEconMarket } from "../lib/economy.mjs";

const [cmd, ...rest] = process.argv.slice(2);
const args = Object.fromEntries(rest.reduce((acc, a, i, arr) => (a.startsWith("--") ? [...acc, [a.slice(2), arr[i + 1]]] : acc), []));
const conn = connection();
const scale = (v, dec) => {
  const [w, f = ""] = String(v).split(".");
  if (f.length > dec) throw new Error(`value ${v} has more than ${dec} decimals`);
  return BigInt(w + f.padEnd(dec, "0"));
};
const ts = (s) => (/^\d+$/.test(s) ? Number(s) : Math.floor(new Date(s).getTime() / 1000));

if (cmd === "init") {
  const admin = loadKeypair(process.env.ADMIN_KEYPAIR);
  const attester = new PublicKey(args.attester ?? admin.publicKey.toBase58());
  const sig = await send(conn, [admin], [ixEconInit(admin.publicKey, attester)], "economy initialize_config");
  console.log(JSON.stringify({ config: econConfig().toBase58(), attester: attester.toBase58(), sig }));
} else if (cmd === "create") {
  const admin = loadKeypair(process.env.ADMIN_KEYPAIR);
  const dec = Number(args.decimals ?? 2);
  const cmpName = (args.cmp ?? "ABOVE").toUpperCase();
  const comparator = { BELOW: 0, ABOVE: 1 }[cmpName];
  if (comparator == null) throw new Error("--cmp must be BELOW or ABOVE");
  for (const k of ["country", "indicator", "period", "threshold", "source", "close", "deadline"]) if (!args[k]) throw new Error(`--${k} is required`);
  const threshold = scale(args.threshold, dec);
  const label = (args.label ?? `${args.country} ${args.period} ${cmpName === "ABOVE" ? ">" : "<"} ${args.threshold}`).slice(0, 32);
  const name = `Canopy Economy: ${args.country} ${args.indicator} ${args.period}`.slice(0, 64);
  const mint = new PublicKey(CFG.collateralMint);
  const marketId = BigInt(Date.now());
  const { ix, pdas } = ixEconCreate(admin.publicKey, mint, {
    marketId, closeTs: ts(args.close), name, initialPriceBps: Number(args["open-bps"] ?? 5000), country: args.country.toUpperCase(),
    indicator: args.indicator, period: args.period, comparator, threshold, decimals: dec, sourceUrl: args.source,
    resolveDeadline: ts(args.deadline), label,
  });
  const createSig = await send(conn, [admin], [ix], "create_economy_market");
  const seed = Number(args.seed ?? 0);
  let seedSig = null;
  if (seed > 0) {
    const atas = userAtas(admin.publicKey, mint, pdas);
    const adminUsdc = await getOrCreateAssociatedTokenAccount(conn, admin, mint, admin.publicKey);
    await mintTo(conn, admin, mint, adminUsdc.address, admin, BigInt(seed * 1e6));
    seedSig = await send(conn, [admin], [
      createAssociatedTokenAccountIdempotentInstruction(admin.publicKey, atas.yes, admin.publicKey, pdas.yesMint),
      createAssociatedTokenAccountIdempotentInstruction(admin.publicKey, atas.no, admin.publicKey, pdas.noMint),
      ixDepositLiquidity(admin.publicKey, mint, pdas, atas, seed * 1e6, seed * 1e6),
    ], `deposit_liquidity ${seed} test-USDC (Canopy seed liquidity)`);
  }
  console.log("ECON_MARKET " + JSON.stringify({ market: pdas.market.toBase58(), label, threshold: threshold.toString(), decimals: dec, createSig, seedSig }));
} else if (cmd === "attest") {
  const attester = loadKeypair(process.env.ADMIN_KEYPAIR);
  for (const k of ["market", "value", "evidence"]) if (!args[k]) throw new Error(`--${k} is required`);
  const value = scale(args.value, Number(args.decimals ?? 2));
  // Evidence hash = sha256 of "<evidence url>|<value as passed>" so the on-chain record commits to exactly what was attested.
  const hash = crypto.createHash("sha256").update(`${args.evidence}|${args.value}`).digest();
  const sig = await send(conn, [attester], [ixEconAttest(attester.publicKey, new PublicKey(args.market), value, args.evidence, hash)], "attest_and_resolve");
  console.log(JSON.stringify({ market: args.market, value: value.toString(), evidence: args.evidence, hash: hash.toString("hex"), sig }));
} else if (cmd === "list") {
  const bs58 = (await import("bs58")).default;
  const accs = await conn.getProgramAccounts(ECON, { filters: [{ memcmp: { offset: 0, bytes: bs58.encode(accDisc("EconMarket")) } }] });
  for (const a of accs) {
    const m = decodeEconMarket(a.account.data);
    if (m) log(a.pubkey.toBase58(), m.pmMarket.toBase58(), m.country, m.indicator, m.period, m.label, m.status, m.status === "RESOLVED" ? `value=${m.attestedValue} yes=${m.yesWon}` : "");
  }
} else {
  console.log("commands: init | create | attest | list");
}
