import { ImageResponse } from "next/og";

// Social preview (T4). Static text only — no figures, no claims beyond what the app shows.
export const alt = "Canopy — protection against the prices you can't control";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#0b3a25", color: "white" }}>
        <div style={{ fontSize: 28, letterSpacing: 6, color: "#d8f3e1", textTransform: "uppercase" }}>Canopy · on Solana</div>
        <div style={{ fontSize: 72, fontWeight: 700, marginTop: 24, lineHeight: 1.1 }}>Protection against the prices you can&apos;t control.</div>
        <div style={{ fontSize: 32, marginTop: 32, color: "#d8f3e1" }}>Fuel, currency, gold, crypto — conditional payouts priced by an on-chain AMM, settled by Pyth.</div>
        <div style={{ fontSize: 22, marginTop: 48, color: "#9fd8b6" }}>Devnet demo · Not insurance, not financial advice</div>
      </div>
    ),
    size,
  );
}
