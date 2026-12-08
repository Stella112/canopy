import type { ReactNode } from "react";

// Shared frame for generated preview images (next/og). Plain text only; every figure passed in comes from devnet.
export function OgFrame({ kicker, title, children }: { kicker: string; title: string; children?: ReactNode }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#0b3a25", color: "white" }}>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 26, letterSpacing: 6, color: "#d8f3e1", textTransform: "uppercase" }}>{kicker}</div>
        <div style={{ fontSize: 64, fontWeight: 700, marginTop: 20, lineHeight: 1.1 }}>{title}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>{children}</div>
      <div style={{ fontSize: 22, color: "#9fd8b6" }}>Devnet demo · test funds · Not insurance, not financial advice</div>
    </div>
  );
}
