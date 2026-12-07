// S2: keyless path — read Pyth sponsored push-feed accounts (PriceUpdateV2) directly from devnet.
// Uses @pythnetwork/pyth-solana-receiver@0.17.0 fetchPriceFeedAccount(shardId, feedId) (PythSolanaReceiver.d.ts:297).
import { Connection } from "@solana/web3.js";
// The SDK class can't be loaded in Node 22 (ESM: jito-ts extensionless import; CJS: rpc-websockets exports).
// So: PDA seeds copied from SDK dist/cjs/PythSolanaReceiver.cjs getPriceFeedAccountForProgram
// ([shard u16 LE, feedId] under push-oracle program, address.cjs:48), and PriceUpdateV2 decoded per the
// SDK-bundled receiver IDL v0.2.1 (dist/cjs/idl/pyth_solana_receiver.cjs: priceUpdateV2, VerificationLevel, PriceFeedMessage).
import { PublicKey } from "@solana/web3.js";
const PUSH_ORACLE = new PublicKey("pythWSnswVUd12oZpeFP8e9CVaEqJg25g1Vtc2biRsT");
const RECEIVER = new PublicKey("rec5EKMGg6MxZYaMdyBfgwp4d5rB9T1VQH5pJv5LtFJ");
function feedAccount(shard, idHex) {
  const sb = Buffer.alloc(2); sb.writeUInt16LE(shard, 0);
  return PublicKey.findProgramAddressSync([sb, Buffer.from(idHex.replace(/^0x/, ""), "hex")], PUSH_ORACLE)[0];
}
function decodePriceUpdateV2(d) {
  let o = 8; // anchor discriminator
  const writeAuthority = new PublicKey(d.subarray(o, o + 32)); o += 32;
  const tag = d[o]; o += 1;
  let verification;
  if (tag === 0) { verification = { partial: d[o] }; o += 1; } else if (tag === 1) verification = "full"; else throw new Error("bad VerificationLevel tag " + tag);
  const feedId = d.subarray(o, o + 32).toString("hex"); o += 32;
  const price = d.readBigInt64LE(o); o += 8;
  const conf = d.readBigUInt64LE(o); o += 8;
  const exponent = d.readInt32LE(o); o += 4;
  const publishTime = d.readBigInt64LE(o); o += 8;
  const prevPublishTime = d.readBigInt64LE(o); o += 8;
  const emaPrice = d.readBigInt64LE(o); o += 8;
  const emaConf = d.readBigUInt64LE(o); o += 8;
  const postedSlot = d.readBigUInt64LE(o); o += 8;
  return { writeAuthority, verification, feedId, price, conf, exponent, publishTime, prevPublishTime, emaPrice, emaConf, postedSlot };
}

const FEEDS = {
  "SOL/USD": "0xef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d",
  "BTC/USD": "0xe62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43",
  "BRENT/USD 24/7 idx": "0xf33ce961935076ef4dc98be75cf2126046eac1bffdcd7a0fa05ccf18b746fda6",
  "WTI1M/USD 23/5 idx": "0xf2464139c45f26097e0173b03207c4a490dbd8bf1b72dfbf064eeb832c7c2933",
  "PYTHOIL/USD 24/7": "0x67784f72e95ac01337edb7d7bd5bbd1c03669101b7068a620df228ed4e52ef14",
  "XAU/USD": "0x765d2ba906dbc32ca17cc11f5310a89e9ee1f6420508c63861f2f8ba4ee34bb2",
  "EUR/USD": "0xa995d00bb36a63cef7fd2c287dc105fc8f3d93779f062f09551b0af3e81ec30b",
  "EUR/USD 24/7 idx": "0xc7feb6665b0906fd7db8872e556382c92fcca92dd45bfc7c7dd7dfaf159fa0e9",
};
const rpc = process.env.RPC_URL ?? "https://api.devnet.solana.com";
const conn = new Connection(rpc, "confirmed");
const now = Math.floor(Date.now() / 1000);
console.log(`cluster ${rpc}, local now ${now}`);
for (const shard of [0, 1]) {
  for (const [name, id] of Object.entries(FEEDS)) {
    const addr = feedAccount(shard, id);
    const info = await conn.getAccountInfo(addr);
    if (!info) { console.log(`shard ${shard} ${name.padEnd(20)} ${addr.toBase58()}  — no account`); continue; }
    const m = decodePriceUpdateV2(info.data);
    const idOk = m.feedId === id.replace(/^0x/, "");
    const px = Number(m.price) * 10 ** m.exponent, conf = Number(m.conf) * 10 ** m.exponent;
    console.log(`shard ${shard} ${name.padEnd(20)} ${addr.toBase58()} owner=${info.owner.toBase58() === RECEIVER.toBase58() ? "receiver" : info.owner.toBase58()} feedId_match=${idOk} price ${px} ± ${conf} (${(conf / px * 100).toFixed(4)}%) expo ${m.exponent} publish_time ${m.publishTime} age ${now - Number(m.publishTime)}s verification ${JSON.stringify(m.verification)} postedSlot ${m.postedSlot}`);
  }
}
