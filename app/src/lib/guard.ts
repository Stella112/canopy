// Guard deep links. Payload format must match keeper/guardRules.mjs (tested in tests/guard.test.mjs).
import devnet from "@/config/devnet.json";

const BOT = (devnet as { telegramBot?: string }).telegramBot ?? null;
const SAFE = /^[A-Za-z0-9_-]{1,64}$/;

export function priceWatchPayload(feed: string, side: "L" | "S", liq: number, distBps: number): string {
  if (!/^[A-Z0-9]+$/.test(feed) || !(liq > 0) || !Number.isFinite(liq)) throw new Error("Enter a valid liquidation price.");
  if (!Number.isInteger(distBps) || distBps < 10 || distBps > 5000) throw new Error("Alert distance must be between 0.1% and 50%.");
  const s = `p_${feed}_${side}_${String(liq).replace(".", "d")}_${distBps}`;
  if (!SAFE.test(s)) throw new Error("Price has too many digits for a Telegram link.");
  return s;
}
export const marketWatchPayload = (coverMarket: string) => `m_${coverMarket}`;
export const telegramLink = (payload: string) => (BOT ? `https://t.me/${BOT}?start=${payload}` : null);
export const BOT_NAME = BOT;
