"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ShareBar } from "@/components/ShareBar";
import { RequestMarket, requestPath } from "@/components/RequestMarket";
import { countryName } from "@/lib/economy";

/** Opens a market request someone shared. The request lives only in the link. */
export default function RequestPage() {
  const [req, setReq] = useState<{ q: string; c?: string } | null>(null);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const q = (p.get("q") ?? "").slice(0, 160);
    const c = p.get("c")?.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 2) || undefined;
    setReq(q ? { q, c } : { q: "" });
  }, []);
  if (!req) return null;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {req.q ? (
        <section className="rounded-2xl border border-stone-200 bg-white p-6">
          <p className="text-xs uppercase tracking-wide text-stone-500">Market request{req.c ? ` · ${countryName(req.c)}` : ""}</p>
          <h1 className="mt-2 text-2xl font-semibold">&ldquo;{req.q}&rdquo;</h1>
          <p className="mt-3 text-sm text-stone-600">A friend would like a prediction market on this. It is a request, not a market: nothing is traded yet and no price exists.</p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-stone-700">
            <li><b>Price markets</b> (gold, SOL, BTC, EUR/USD): anyone can create and seed one in <Link className="underline" href="/protect">Protect</Link>.</li>
            <li><b>Economy markets</b> (inflation, fuel, interest rates): created on Canopy Economy with an official source; on devnet the Canopy team creates them. <Link className="underline" href={`/local${req.c ? `?c=${req.c}` : ""}`}>See Canopy Local</Link>.</li>
            <li><b>Events</b> (AI, culture, world): may already exist on other venues; <Link className="underline" href="/explore">browse external markets</Link>.</li>
          </ul>
          <div className="mt-4 border-t border-stone-100 pt-4"><ShareBar title="Back this request" path={requestPath(req.q, req.c)} text={`Market request for Canopy: ${req.q}`} /></div>
        </section>
      ) : <h1 className="text-2xl font-semibold">Request a market</h1>}
      <section className="rounded-2xl border border-stone-200 bg-white p-6"><RequestMarket country={req.c} /></section>
    </div>
  );
}
