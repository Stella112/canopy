"use client";
import { useEffect, useMemo, useState } from "react";
import { useConnection } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { Badge } from "@/components/Badge";
import { CFG, fmtUsdc, pdasFromMarket, quoteBuyYes, toNum, type CoverMarket, type Quote } from "@/lib/canopy";
import { payoffRange, payoffSeries, perpPnlAt, coverPnlAt, type PayoffInput } from "@/lib/payoff";

const C_WITH = "#16794a"; // canopy-600 — validated pair (light surface) with C_WITHOUT
const C_WITHOUT = "#c2410c";
const W = 560, H = 240, PAD = { l: 56, r: 12, t: 12, b: 28 };
const usd = (n: number) => `${n < 0 ? "−" : n > 0 ? "+" : ""}$${Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
const px = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: n < 10 ? 4 : 2 });

/** Perp result at expiry across prices, with vs without the recommended Cover. Premium/payout = live AMM quote. */
export function PayoffChart({ m, side, size, entry, liq, spot }: { m: CoverMarket; side: "L" | "S"; size: number; entry: number; liq: number | null; spot: number }) {
  const { connection } = useConnection();
  const [spend, setSpend] = useState("10");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const spendRaw = (() => { const v = Number(spend); return Number.isFinite(v) && v > 0 ? BigInt(Math.round(v * 1e6)) : 0n; })();

  useEffect(() => {
    setQuote(null); setErr(null);
    if (spendRaw < 1_000n) return;
    const t = setTimeout(() => {
      // Sizing quote from Canopy's quote wallet (holds test-USDC), so it works before you connect or fund a wallet.
      quoteBuyYes(connection, new PublicKey(CFG.quoteWallet), pdasFromMarket(m.pmMarket), spendRaw).then(setQuote).catch((e) => setErr(e instanceof Error ? e.message : String(e)));
    }, 400);
    return () => clearTimeout(t);
  }, [connection, m.pmMarket, spendRaw]);

  const strike = toNum(m.strike, m.expo);
  const input: PayoffInput | null = quote && size > 0 && entry > 0
    ? { side, size, entry, liq, strike, comparator: m.comparator, premium: Number(quote.payRaw) / 1e6, payout: Number(quote.yesOutRaw) / 1e6 }
    : null;
  const [lo, hi] = payoffRange([spot, entry, strike, liq ?? 0]);
  const pts = useMemo(() => (input ? payoffSeries(input, lo, hi) : []), [input?.side, input?.size, input?.entry, input?.liq, input?.premium, input?.payout, strike, lo, hi]); // eslint-disable-line react-hooks/exhaustive-deps

  const ys = pts.flatMap((p) => [p.without, p.withCover, 0]);
  const yMin = Math.min(...ys), yMax = Math.max(...ys), yPad = (yMax - yMin || 1) * 0.08;
  const X = (x: number) => PAD.l + ((x - lo) / (hi - lo)) * (W - PAD.l - PAD.r);
  const Y = (y: number) => PAD.t + (1 - (y - (yMin - yPad)) / (yMax - yMin + 2 * yPad)) * (H - PAD.t - PAD.b);
  const path = (k: "without" | "withCover") => pts.map((p, i) => `${i ? "L" : "M"}${X(p.x).toFixed(1)},${Y(p[k]).toFixed(1)}`).join("");
  const h = hover != null ? pts[hover] : null;
  const keyRows = input ? [["Today (Pyth)", spot], ["Cover strike", strike], ...(liq ? [["Liquidation", liq]] : []), ["Entry", entry]] as [string, number][] : [];

  // Vertical markers; ones closer than 28px share one label (e.g. "now / entry") so labels never collide.
  const short: Record<string, string> = { "Today (Pyth)": "now", "Cover strike": "strike", Liquidation: "liq", Entry: "entry" };
  const markers: { x: number; text: string }[] = [];
  for (const [label, v] of keyRows) {
    const x = X(v), near = markers.find((mk) => Math.abs(mk.x - x) < 28);
    if (near) near.text += ` / ${short[label]}`; else markers.push({ x, text: short[label] });
  }

  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">Result at expiry: with vs without cover</h2><Badge kind="YOUR INPUT">your position numbers</Badge><Badge kind="LIVE (devnet)">cover quote</Badge></div>
      <label className="block">Spend on cover (test-USDC)
        <input inputMode="decimal" value={spend} onChange={(e) => setSpend(e.target.value)} className="mt-1 w-40 rounded-lg border border-stone-300 px-3 py-1.5 tabular-nums" />
        {quote && <span className="ml-2 text-stone-600">buys {fmtUsdc(quote.yesOutRaw)} YES → pays {fmtUsdc(quote.yesOutRaw)} if the condition is true (live AMM quote)</span>}
      </label>
      {err && <p role="alert" className="text-red-700">{err}</p>}
      {!(size > 0 && entry > 0) && <p className="text-stone-500">Enter your position size and entry price above to see the chart.</p>}
      {input && (
        <>
          <div className="flex gap-4 text-xs text-stone-700" aria-hidden>
            <span className="flex items-center gap-1"><svg width="22" height="6"><line x1="0" y1="3" x2="22" y2="3" stroke={C_WITHOUT} strokeWidth="2" strokeDasharray="5 3" /></svg>Position only</span>
            <span className="flex items-center gap-1"><svg width="22" height="6"><line x1="0" y1="3" x2="22" y2="3" stroke={C_WITH} strokeWidth="2" /></svg>Position + cover</span>
          </div>
          <div className="relative">
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Profit or loss at expiry across prices, with and without cover"
              onMouseLeave={() => setHover(null)}
              onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const fx = ((e.clientX - r.left) / r.width) * W; const i = Math.round(((fx - PAD.l) / (W - PAD.l - PAD.r)) * (pts.length - 1)); setHover(Math.max(0, Math.min(pts.length - 1, i))); }}>
              {[yMin, 0, yMax].map((v) => (
                <g key={v}><line x1={PAD.l} x2={W - PAD.r} y1={Y(v)} y2={Y(v)} stroke={v === 0 ? "#a8a29e" : "#e7e5e4"} strokeWidth="1" />
                  <text x={PAD.l - 6} y={Y(v) + 4} textAnchor="end" fontSize="11" fill="#57534e">{usd(Math.round(v))}</text></g>
              ))}
              {markers.map(({ x, text }) => (
                <g key={text}><line x1={x} x2={x} y1={PAD.t} y2={H - PAD.b} stroke="#d6d3d1" strokeDasharray="2 3" />
                  <text x={x} y={H - 8} textAnchor="middle" fontSize="10" fill="#57534e">{text}</text></g>
              ))}
              <path d={path("without")} fill="none" stroke={C_WITHOUT} strokeWidth="2" strokeDasharray="6 4" />
              <path d={path("withCover")} fill="none" stroke={C_WITH} strokeWidth="2" />
              {h && <g><line x1={X(h.x)} x2={X(h.x)} y1={PAD.t} y2={H - PAD.b} stroke="#57534e" />
                <circle cx={X(h.x)} cy={Y(h.without)} r="4" fill={C_WITHOUT} stroke="#fff" strokeWidth="2" />
                <circle cx={X(h.x)} cy={Y(h.withCover)} r="4" fill={C_WITH} stroke="#fff" strokeWidth="2" /></g>}
            </svg>
            {h && (
              <div className="pointer-events-none absolute top-1 rounded-lg bg-white/95 px-2 py-1 text-xs shadow ring-1 ring-stone-200" style={{ left: `${Math.min(70, (X(h.x) / W) * 100)}%` }}>
                <p className="font-medium">Price at expiry {px(h.x)}</p><p>Position only: {usd(h.without)}</p><p>Position + cover: {usd(h.withCover)}</p>
              </div>
            )}
          </div>
          <button className="text-xs text-canopy-700 underline" onClick={() => setTable((t) => !t)}>{table ? "Hide" : "Show"} as table</button>
          {table && (
            <table className="w-full text-left text-xs tabular-nums">
              <thead><tr className="text-stone-500"><th>Price at expiry</th><th>Position only</th><th>Position + cover</th></tr></thead>
              <tbody>{keyRows.map(([label, v]) => { const a = perpPnlAt(input, v), b = a + coverPnlAt(input, v); return <tr key={label} className="border-t border-stone-100"><td>{label} {px(v)}</td><td>{usd(a)}</td><td>{usd(b)}</td></tr>; })}</tbody>
            </table>
          )}
          <p className="text-xs text-stone-500">Shows the result <b>at expiry</b> only. Past your liquidation price the position loss is capped at the loss at liquidation. A liquidation can happen before expiry even if the expiry price ends up fine — the cover pays only on the expiry price. <b>Excludes funding, fees, slippage and earlier liquidation.</b></p>
        </>
      )}
    </div>
  );
}
