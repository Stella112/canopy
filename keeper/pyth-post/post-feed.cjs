// Post a fully verified Pyth price update into a devnet push-feed account (Pyth push oracle, shard SHARD).
// Used for feeds Pyth does not sponsor on devnet (Brent oil). Runs on the VPS from a folder with
// @pythnetwork/pyth-solana-receiver@0.17.0 + @pythnetwork/hermes-client@3.1.0 installed (see README in this folder).
// Env: PYTH_API_KEY (never printed), PAYER_KEYPAIR, FEED_ID, SHARD (default 0), PYTH_SET=default|pro, LOOP_SECS (0 = once), RPC_URL
const fs = require("fs");
const { Connection, Keypair } = require("@solana/web3.js");
const { Wallet } = require("@coral-xyz/anchor");
const R = require("@pythnetwork/pyth-solana-receiver");

const HERMES = "https://pyth.dourolabs.app/hermes"; // docs.pyth.network, verified in docs/spikes/S2.md §2
const key = process.env.PYTH_API_KEY;
if (!key) throw new Error("PYTH_API_KEY missing");
const feedId = (process.env.FEED_ID || "").replace(/^0x/, "");
const shard = Number(process.env.SHARD || 0);
const pro = process.env.PYTH_SET === "pro";
const conn = new Connection(process.env.RPC_URL || "https://api.devnet.solana.com", "confirmed");
const payer = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(process.env.PAYER_KEYPAIR, "utf8"))));
const receiver = new R.PythSolanaReceiver({
  connection: conn, wallet: new Wallet(payer),
  ...(pro ? { receiverProgramId: R.PRO_COMPATIBLE_RECEIVER_PROGRAM_ID, wormholeProgramId: R.PRO_COMPATIBLE_WORMHOLE_PROGRAM_ID, pushOracleProgramId: R.PRO_COMPATIBLE_PUSH_ORACLE_PROGRAM_ID } : {}),
});
const log = (...a) => console.log(new Date().toISOString(), ...a);

async function latestUpdate() {
  const r = await fetch(`${HERMES}/v2/updates/price/latest?ids[]=${feedId}&encoding=base64`, { headers: { Authorization: `Bearer ${key}` } });
  if (!r.ok) throw new Error(`Hermes HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  const p = j.parsed?.[0]?.price;
  return { data: j.binary.data, price: p };
}

async function once() {
  const u = await latestUpdate();
  log(`Hermes: price ${u.price?.price} expo ${u.price?.expo} conf ${u.price?.conf} publish ${u.price?.publish_time}`);
  const txb = receiver.newTransactionBuilder({ closeUpdateAccounts: true });
  await txb.addUpdatePriceFeed(u.data, shard);
  const sigs = await receiver.provider.sendAll(await txb.buildVersionedTransactions({ computeUnitPriceMicroLamports: 50000, tightComputeBudget: true }), { skipPreflight: true });
  log("sent", sigs.join(" "));
  const addr = receiver.getPriceFeedAccountAddress(shard, feedId);
  const info = await conn.getAccountInfo(addr);
  const acc = await receiver.fetchPriceFeedAccount(shard, feedId);
  log(`push account ${addr.toBase58()} owner ${info?.owner.toBase58()} price ${acc?.priceMessage.price} publish ${acc?.priceMessage.publishTime} verification ${JSON.stringify(acc?.verificationLevel)}`);
}

(async () => {
  log(`payer ${payer.publicKey.toBase58()} feed ${feedId} shard ${shard} set ${pro ? "pro-compatible" : "default"}`);
  const loop = Number(process.env.LOOP_SECS || 0);
  do {
    try { await once(); } catch (e) { log("error:", e.message.slice(0, 400)); if (!loop) process.exitCode = 1; }
    if (loop) await new Promise((r) => setTimeout(r, loop * 1000));
  } while (loop);
})();
