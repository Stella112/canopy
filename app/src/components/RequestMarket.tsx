"use client";
import { useState } from "react";
import { ShareBar } from "@/components/ShareBar";

/** Market request: a shareable link that carries the suggestion itself. No server, no accounts; nothing is stored by Canopy. */
export const requestPath = (question: string, country?: string) =>
  `/request?q=${encodeURIComponent(question.slice(0, 160))}${country ? `&c=${country}` : ""}`;

export function RequestMarket({ country, suggestions = [] }: { country?: string; suggestions?: string[] }) {
  const [q, setQ] = useState("");
  const clean = q.trim();
  return (
    <div className="space-y-2 text-sm">
      <h3 className="font-semibold">Request a market</h3>
      <p className="text-stone-600">Suggest a market you&apos;d like to see and share the request with friends. Requests show us real demand before anyone commits liquidity.</p>
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {suggestions.map((s) => <button key={s} type="button" onClick={() => setQ(s)} className="rounded-full bg-stone-100 px-2.5 py-1 text-xs hover:bg-stone-200">{s}</button>)}
        </div>
      )}
      <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={160} placeholder="e.g. Will Ghana's inflation for January be above your level?"
        className="w-full rounded-lg border border-stone-300 px-3 py-2" />
      {clean.length >= 8 ? <ShareBar title="Send your request" path={requestPath(clean, country)} text={`Market request for Canopy: ${clean}`} />
        : <p className="text-xs text-stone-500">Write at least a few words to get a link.</p>}
    </div>
  );
}
