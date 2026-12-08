import { ImageResponse } from "next/og";
import { OgFrame } from "@/components/og/Frame";
import { loadMarket, outcome, question, yesPrice } from "@/lib/marketSummary";

export const alt = "Canopy market";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 60;

export default async function Image({ params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  const m = await loadMarket(address);
  if (!m) return new ImageResponse(<OgFrame kicker="Canopy · on Solana" title="Market not found" />, size);
  const p = await yesPrice(m);
  return new ImageResponse(
    <OgFrame kicker={`Canopy · ${m.feed?.category ?? "Market"}`} title={question(m)}>
      {p !== null && (
        <div style={{ display: "flex", gap: 24 }}>
          <div style={{ display: "flex", flexDirection: "column", background: "#16794a", borderRadius: 16, padding: "18px 28px" }}>
            <div style={{ fontSize: 24, color: "#d8f3e1" }}>YES (AMM quote)</div>
            <div style={{ fontSize: 52, fontWeight: 700 }}>{`$${p.toFixed(2)}`}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", fontSize: 26, color: "#d8f3e1" }}>
            per $1 payout, quoted live from the pm-AMM
          </div>
        </div>
      )}
      <div style={{ fontSize: 30, marginTop: 20, color: "#d8f3e1" }}>{`${outcome(m)} · settles from Pyth`}</div>
    </OgFrame>,
    size,
  );
}
