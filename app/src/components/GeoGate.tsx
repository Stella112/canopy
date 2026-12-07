"use client";
import { useEffect, useState } from "react";
import type { GeoResult } from "@/lib/geo";
import { BLOCKED } from "@/lib/geo";

/** Gate for any link that leads to opening a perp position (CLAUDE.md §13). Server country check + user attestation. */
export function GeoGate({ children }: { children: React.ReactNode }) {
  const [geo, setGeo] = useState<GeoResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [attest, setAttest] = useState(false);
  useEffect(() => { fetch("/api/geo").then((r) => r.json()).then(setGeo).catch((e) => setErr(String(e))); }, []);
  if (err) return <p className="text-sm text-red-700">Could not check your location ({err}). Opening positions is disabled.</p>;
  if (!geo) return <p className="text-sm text-stone-500">Checking your location…</p>;
  if (geo.blocked) return <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{geo.reason} Market data stays visible (read-only).</p>;
  return (
    <div className="space-y-2 text-sm">
      <p className="text-xs text-stone-500">{geo.country ? `Location check: ${geo.country} (from your connection).` : "Location check unavailable on this server (local dev) — attestation only."}</p>
      <label className="flex items-start gap-2">
        <input type="checkbox" checked={attest} onChange={(e) => setAttest(e.target.checked)} className="mt-1" />
        <span>I am not located in, or a resident of: {Object.values(BLOCKED).map((n) => n.split(" (")[0]).join(", ")}, and I am not using a VPN to hide my location.</span>
      </label>
      {attest ? children : <p className="text-xs text-stone-500">Tick the box to continue.</p>}
    </div>
  );
}
