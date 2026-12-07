"use client";
import { useState } from "react";
import { BOT_NAME, priceWatchPayload, telegramLink } from "@/lib/guard";
import { distanceText } from "@/lib/hedge";

/** Builds the Telegram deep link for a price watch. The keeper picks it up when the user presses Start in Telegram. */
export function GuardLink({ feed, side, liq, price, defaultPct = 5 }: { feed: string; side: "L" | "S"; liq: number | null; price: number | null; defaultPct?: number }) {
  const [pct, setPct] = useState(String(defaultPct));
  let link: string | null = null, err: string | null = null;
  try {
    if (liq == null) throw new Error("Enter your liquidation price first.");
    link = telegramLink(priceWatchPayload(feed, side, liq, Math.round(Number(pct) * 100)));
    if (!link) err = "Telegram bot not configured.";
  } catch (e) { err = e instanceof Error ? e.message : String(e); }
  return (
    <div className="space-y-2 text-sm">
      <label className="block">Alert me when the price is within
        <span className="ml-2 inline-flex items-center gap-1"><input inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} className="w-16 rounded-lg border border-stone-300 px-2 py-1 tabular-nums" />%</span>
        <span className="ml-1">of my liquidation price</span>
      </label>
      {price != null && liq != null && <p className="text-stone-600">Right now: {distanceText(side, price, liq)}</p>}
      {link ? (
        <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-lg bg-sky-600 px-4 py-2 font-medium text-white hover:bg-sky-700">
          Turn on alerts in Telegram (@{BOT_NAME})
        </a>
      ) : <p className={liq == null ? "text-stone-500" : "text-red-700"}>{err}</p>}
      <p className="text-xs text-stone-500">Opens Telegram; press <b>Start</b>. You&apos;ll also get a message if the price moves away again or crosses the level. Send /list or /stop to the bot any time.</p>
    </div>
  );
}
