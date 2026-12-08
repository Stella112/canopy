import { ImageResponse } from "next/og";
import { OgFrame } from "@/components/og/Frame";
import { cardData } from "@/lib/card";
import { loadMarket, position, question } from "@/lib/marketSummary";

export const alt = "Canopy position card";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 60;

export default async function Image({ params }: { params: Promise<{ market: string; wallet: string }> }) {
  const { market, wallet } = await params;
  const m = await loadMarket(market);
  if (!m) return new ImageResponse(<OgFrame kicker="Canopy · on Solana" title="Market not found" />, size);
  const c = cardData(m, await position(m, wallet), wallet);
  return new ImageResponse(
    <OgFrame kicker={c.kicker} title={question(m)}>
      <div style={{ fontSize: 48, fontWeight: 700, color: "#ffffff" }}>{c.headline}</div>
      {c.lines.map((l) => <div key={l} style={{ fontSize: 26, marginTop: 10, color: "#d8f3e1" }}>{l}</div>)}
      <div style={{ fontSize: 28, marginTop: 20, color: "#9fd8b6" }}>What&apos;s your prediction? Open the link.</div>
    </OgFrame>,
    size,
  );
}
