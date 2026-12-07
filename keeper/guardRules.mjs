// Guard: pure logic (no I/O) — Telegram /start payload codec and alert state rules. Tested in tests/guard.test.mjs.
// Telegram deep-link payload: A-Z a-z 0-9 _ - only, max 64 chars (docs/spikes/t3_facts.txt #1).
//   price watch:  p_<FEED>_<L|S>_<liqPrice with '.'→'d'>_<distBps>    e.g. p_SOL_L_55d2_500
//   market watch: m_<coverMarketAddress>
const MAX_LEN = 64;
const SAFE = /^[A-Za-z0-9_-]+$/;

export function encodePriceWatch({ feed, side, liq, distBps }) {
  if (!/^[A-Z0-9]+$/.test(feed)) throw new Error("bad feed key");
  if (side !== "L" && side !== "S") throw new Error("side must be L or S");
  if (!(liq > 0) || !Number.isFinite(liq)) throw new Error("liquidation price must be > 0");
  if (!Number.isInteger(distBps) || distBps < 10 || distBps > 5000) throw new Error("distance must be 0.1%–50%");
  const s = `p_${feed}_${side}_${String(liq).replace(".", "d")}_${distBps}`;
  if (s.length > MAX_LEN || !SAFE.test(s)) throw new Error("payload too long or unsafe");
  return s;
}

export function encodeMarketWatch(coverMarket) {
  const s = `m_${coverMarket}`;
  if (s.length > MAX_LEN || !SAFE.test(s)) throw new Error("payload too long or unsafe");
  return s;
}

export function decodePayload(s) {
  if (typeof s !== "string" || s.length > MAX_LEN || !SAFE.test(s)) return null;
  let m = s.match(/^p_([A-Z0-9]+)_([LS])_(\d+(?:d\d+)?)_(\d+)$/);
  if (m) {
    const liq = Number(m[3].replace("d", "."));
    const distBps = Number(m[4]);
    if (!(liq > 0) || distBps < 10 || distBps > 5000) return null;
    return { kind: "price", feed: m[1], side: m[2], liq, distBps };
  }
  m = s.match(/^m_([1-9A-HJ-NP-Za-km-z]{32,44})$/);
  if (m) return { kind: "market", market: m[1] };
  return null;
}

// Distance from the current price to the liquidation price, as a fraction of price, in the direction that hurts.
// Long (L) is liquidated when price falls to liq; short (S) when price rises to liq. Negative = past liquidation.
export function distanceBps(side, price, liq) {
  const d = side === "L" ? (price - liq) / price : (liq - price) / price;
  return Math.round(d * 10000);
}

// Price alert state: FAR → NEAR (within distBps) → BREACHED (price at/through liq). Alert on every change.
export function priceState(side, price, liq, distBps) {
  const d = distanceBps(side, price, liq);
  return d <= 0 ? "BREACHED" : d <= distBps ? "NEAR" : "FAR";
}

// Market alert state from a decoded cover market. EXPIRING = within `soonSecs` of expiry.
export function marketState(m, now, soonSecs = 600) {
  if (m.statusName === "RESOLVED" || m.statusName === "ADMIN_RESOLVED") return m.yesWon ? "SETTLED_YES" : "SETTLED_NO";
  if (m.statusName === "UNRESOLVED") return "UNRESOLVED";
  if (now >= m.expiry) return "EXPIRED";
  if (m.expiry - now <= soonSecs) return "EXPIRING";
  return "OPEN";
}

// Returns true when a transition deserves a message. First observation of a watch only reports non-quiet states.
export function shouldAlert(prev, next) {
  if (prev === next) return false;
  if (prev == null) return next !== "FAR" && next !== "OPEN";
  return true;
}
