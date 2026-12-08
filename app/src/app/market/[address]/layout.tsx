import type { ReactNode } from "react";
import { loadMarket, question } from "@/lib/marketSummary";

export async function generateMetadata({ params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  const m = await loadMarket(address);
  if (!m) return { title: "Market" };
  const q = question(m);
  return { title: q, openGraph: { title: `${q} · Canopy`, description: "Conditional payout market on Solana devnet, settled by Pyth. Test funds only. Not insurance, not financial advice." } };
}

export default function Layout({ children }: { children: ReactNode }) { return children; }
