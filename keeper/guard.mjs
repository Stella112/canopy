// Guard keeper: MONITOR ONLY. It reads Pyth prices and Canopy markets and sends Telegram messages.
// It holds no keypair and never sends a transaction or places an order.
//  - Subscriptions arrive as Telegram deep links: t.me/<bot>?start=<payload> (payload codec: guardRules.mjs).
//  - Prices: devnet Pyth push accounts (PriceUpdateV2), the same accounts Cover settles from.
//  - Store: local SQLite (keeper/data/guard.sqlite, gitignored) mapping chat id → watches. Nothing else is stored.
// Usage: node keeper/guard.mjs [--once]     (reads TELEGRAM_BOT_TOKEN and HELIUS_RPC_URL/RPC_URL from .env; never prints them)
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { ROOT, FEEDS, PublicKey, connection, decodePriceUpdateV2, fetchCoverMarkets, log, sleep } from "../scripts/lib/canopy.mjs";
import { decodePayload, priceState, marketState, shouldAlert, distanceBps } from "./guardRules.mjs";

const env = Object.fromEntries(
  (fs.existsSync(path.join(ROOT, ".env")) ? fs.readFileSync(path.join(ROOT, ".env"), "utf8") : "")
    .split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const TOKEN = process.env.TELEGRAM_BOT_TOKEN || env.TELEGRAM_BOT_TOKEN;
if (!TOKEN) throw new Error("TELEGRAM_BOT_TOKEN missing in .env");
const RPC = process.env.RPC_URL || env.HELIUS_RPC_URL || "https://api.devnet.solana.com";
const APP_URL = process.env.APP_URL || env.APP_URL || "http://localhost:3000";
const STALE_SECS = 600;
const DISCLAIMER = "Guard monitors and alerts. It cannot guarantee that liquidation is avoided.";
const once = process.argv.includes("--once");
process.env.RPC_URL = RPC;
const conn = connection();

// ---- store ----
fs.mkdirSync(path.join(ROOT, "keeper/data"), { recursive: true });
const db = new DatabaseSync(path.join(ROOT, "keeper/data/guard.sqlite"));
db.exec(`CREATE TABLE IF NOT EXISTS watches (
  id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER NOT NULL, payload TEXT NOT NULL,
  state TEXT, created INTEGER NOT NULL, UNIQUE(chat_id, payload));
CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT);`);
const kvGet = (k) => db.prepare("SELECT v FROM kv WHERE k=?").get(k)?.v;
const kvSet = (k, v) => db.prepare("INSERT INTO kv(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").run(k, String(v));

// ---- telegram (Bot API: getUpdates, sendMessage) ----
const redact = (s) => String(s).split(TOKEN).join("<TOKEN>");
async function tg(method, body) {
  const res = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}),
  });
  const json = await res.json();
  if (!json.ok) throw new Error(redact(`${method} failed: HTTP ${res.status} ${JSON.stringify(json)}`));
  return json.result;
}
async function say(chatId, text) {
  const r = await tg("sendMessage", { chat_id: chatId, text, disable_web_page_preview: true });
  log(`sent message ${r.message_id} to chat ${chatId}: ${text.split("\n")[0]}`);
  return r;
}

// ---- prices / markets ----
const feedByKey = (k) => FEEDS.find((f) => f.key === k && f.status === "LIVE" && f.pushAccount);
const feedById = (id) => FEEDS.find((f) => f.feedId.toLowerCase() === id.toLowerCase());
async function readPrice(f) {
  const info = await conn.getAccountInfo(new PublicKey(f.pushAccount));
  if (!info) throw new Error(`push account ${f.pushAccount} not found`);
  const p = decodePriceUpdateV2(info.data, f.feedId);
  return { value: Number(p.price) * 10 ** p.expo, conf: Number(p.conf) * 10 ** p.expo, publishTime: p.publishTime };
}
const fmt = (v) => v.toLocaleString("en-US", { maximumSignificantDigits: 6 });
const strikeOf = (m) => Number(m.strike) * 10 ** m.expo;

function describe(w) {
  if (w.kind === "price") return `${w.feed} ${w.side === "L" ? "long" : "short"}, liquidation ${fmt(w.liq)}, alert within ${w.distBps / 100}%`;
  return `market ${w.market.slice(0, 6)}… expiry and settlement`;
}

// ---- commands ----
async function handleUpdate(u) {
  const msg = u.message;
  if (!msg?.chat || typeof msg.text !== "string") return;
  const chatId = msg.chat.id;
  const [cmd, arg] = msg.text.trim().split(/\s+/, 2);
  if (cmd === "/start" && arg) {
    const w = decodePayload(arg);
    if (!w || (w.kind === "price" && !feedByKey(w.feed))) return say(chatId, "That Guard link is not valid. Create a new one in Canopy → Guard.");
    db.prepare("INSERT OR IGNORE INTO watches(chat_id,payload,state,created) VALUES(?,?,NULL,?)").run(chatId, arg, Math.floor(Date.now() / 1000));
    log(`watch added chat ${chatId}: ${arg}`);
    await say(chatId, `Guard is on: ${describe(w)}.\nPrices: Pyth (devnet push feed). Send /list to see your alerts, /stop to remove them.\n${DISCLAIMER}`);
    return evaluate(db.prepare("SELECT * FROM watches WHERE chat_id=? AND payload=?").get(chatId, arg), await fetchCoverMarkets(conn));
  }
  if (cmd === "/start") return say(chatId, `Hi! I'm Canopy Guard. Create an alert in the Canopy app (${APP_URL}/guard) and open the link it gives you.\n${DISCLAIMER}`);
  if (cmd === "/list") {
    const rows = db.prepare("SELECT * FROM watches WHERE chat_id=? ORDER BY id").all(chatId);
    return say(chatId, rows.length ? rows.map((r) => `#${r.id} ${describe(decodePayload(r.payload))} — ${r.state ?? "checking"}`).join("\n") : "No alerts yet.");
  }
  if (cmd === "/stop") {
    const n = arg ? db.prepare("DELETE FROM watches WHERE chat_id=? AND id=?").run(chatId, Number(arg)).changes
                  : db.prepare("DELETE FROM watches WHERE chat_id=?").run(chatId).changes;
    return say(chatId, `Removed ${n} alert(s).`);
  }
}

// ---- evaluation ----
async function evaluate(row, markets) {
  const w = decodePayload(row.payload);
  if (!w) return;
  let next, text;
  if (w.kind === "price") {
    const f = feedByKey(w.feed);
    const p = await readPrice(f);
    const age = Math.floor(Date.now() / 1000) - p.publishTime;
    if (age > STALE_SECS) { log(`#${row.id} ${w.feed}: Pyth price is ${age}s old — not evaluated`); return; }
    next = priceState(w.side, p.value, w.liq, w.distBps);
    const d = distanceBps(w.side, p.value, w.liq) / 100;
    const head = { NEAR: "⚠️ Guard: price is close to your liquidation price", BREACHED: "🚨 Guard: price has reached your liquidation price", FAR: "✅ Guard: price moved away from your liquidation price" }[next];
    text = `${head}\n${f.label}: ${fmt(p.value)} (Pyth, ±${fmt(p.conf)}, ${age}s old)\nYour ${w.side === "L" ? "long" : "short"} liquidates at ${fmt(w.liq)} — distance ${d.toFixed(2)}%.\nCanopy never trades for you.\n${DISCLAIMER}`;
  } else {
    const m = markets.find((x) => x.address.toBase58() === w.market);
    if (!m) { log(`#${row.id}: market ${w.market} not found`); return; }
    const now = Math.floor(Date.now() / 1000);
    next = marketState(m, now);
    const f = feedById(m.feedId);
    const name = `${f?.label ?? m.label}: pays if ${m.comparator === 0 ? "below" : "above"} ${fmt(strikeOf(m))}`;
    text = {
      OPEN: `Guard: ${name} is open.`,
      EXPIRING: `⏳ Guard: ${name} expires in ${Math.max(0, Math.round((m.expiry - now) / 60))} min.`,
      EXPIRED: `⌛ Guard: ${name} has expired and is waiting for its Pyth settlement price.`,
      SETTLED_YES: `🔔 Guard: ${name} settled YES at ${fmt(Number(m.resolvedPrice) * 10 ** m.expo)} (Pyth). YES holders can claim: ${APP_URL}/market/${w.market}`,
      SETTLED_NO: `🔔 Guard: ${name} settled NO at ${fmt(Number(m.resolvedPrice) * 10 ** m.expo)} (Pyth). NO holders can claim: ${APP_URL}/market/${w.market}`,
      UNRESOLVED: `❗ Guard: ${name} is UNRESOLVED (no valid Pyth price in the window). It has been escalated for review.`,
    }[next];
  }
  if (shouldAlert(row.state, next)) await say(row.chat_id, text);
  if (row.state !== next) db.prepare("UPDATE watches SET state=? WHERE id=?").run(next, row.id);
}

async function tick() {
  const rows = db.prepare("SELECT * FROM watches").all();
  if (!rows.length) return;
  const markets = rows.some((r) => r.payload.startsWith("m_")) ? await fetchCoverMarkets(conn) : [];
  for (const r of rows) { try { await evaluate(r, markets); } catch (e) { console.error(`#${r.id} error:`, redact(e.message)); } }
}

async function poll(timeout) {
  const offset = Number(kvGet("offset") ?? 0);
  const updates = await tg("getUpdates", { offset, timeout, allowed_updates: ["message"] });
  for (const u of updates) {
    kvSet("offset", u.update_id + 1);
    try { await handleUpdate(u); } catch (e) { console.error("update error:", redact(e.message)); }
  }
}

log(`guard keeper (monitor only) ${once ? "once" : "loop"}; rpc ${new URL(RPC).host}; ${db.prepare("SELECT COUNT(*) n FROM watches").get().n} watches`);
do {
  try { await poll(once ? 0 : 10); await tick(); } catch (e) { console.error("loop error:", redact(e.message)); await sleep(5000); }
} while (!once);
