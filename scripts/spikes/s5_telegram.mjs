// S5 Telegram spike: getMe → getUpdates (find chat from /start) → sendMessage.
// Reads TELEGRAM_BOT_TOKEN from ../../.env. Never prints the token.
// Bot API methods used: getMe, getUpdates, sendMessage (https://core.telegram.org/bots/api).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const env = Object.fromEntries(
  fs.readFileSync(path.join(ROOT, ".env"), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const TOKEN = env.TELEGRAM_BOT_TOKEN;
if (!TOKEN) throw new Error("TELEGRAM_BOT_TOKEN missing in .env");

const redact = (s) => String(s).split(TOKEN).join("<TOKEN>");
async function call(method, body) {
  const res = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const json = await res.json();
  if (!json.ok) throw new Error(redact(`${method} failed: HTTP ${res.status} ${JSON.stringify(json)}`));
  return json.result;
}

const ts = () => new Date().toISOString();
const me = await call("getMe");
console.log(ts(), "getMe:", JSON.stringify({ id: me.id, is_bot: me.is_bot, username: me.username }));

let chatId = env.TELEGRAM_CHAT_ID || process.env.TELEGRAM_CHAT_ID;
if (!chatId) {
  const updates = await call("getUpdates", { allowed_updates: ["message"] });
  const starts = updates.filter((u) => u.message?.chat && /^\/start/.test(u.message.text ?? ""));
  console.log(ts(), `getUpdates: ${updates.length} updates, ${starts.length} /start`);
  if (!starts.length) {
    console.log("NO_START: send /start to @" + me.username + " in Telegram, then re-run.");
    process.exit(2);
  }
  chatId = String(starts.at(-1).message.chat.id);
  console.log(ts(), "chat from /start:", JSON.stringify({ chat_id: chatId, type: starts.at(-1).message.chat.type }));
}

const text = "Canopy S5 test ✅ — Guard alerts will arrive here. (Devnet demo. Test funds only.)";
const msg = await call("sendMessage", { chat_id: chatId, text });
console.log(ts(), "sendMessage:", JSON.stringify({ message_id: msg.message_id, chat_id: msg.chat.id, date: msg.date }));
console.log("CHAT_ID_FOR_ENV=" + chatId);
