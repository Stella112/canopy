import type { ReactNode } from "react";
import { Geist } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { Nav } from "@/components/Nav";

const SITE = process.env.NEXT_PUBLIC_SITE_URL;
const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });

export const metadata = {
  ...(SITE ? { metadataBase: new URL(SITE) } : {}),
  title: { default: "Canopy — Predict the world. Protect what matters.", template: "%s · Canopy" },
  description: "Prediction markets on Solana that protect against the prices you can't control. Settled by Pyth and official data. Devnet demo.",
  openGraph: { title: "Canopy", description: "Predict the world. Protect what matters. Prediction markets on Solana, settled by Pyth and official data. Devnet demo.", type: "website" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={geist.variable}>
      <body className="min-h-screen font-sans">
        <Providers>
          <Nav />
          <div className="md:pl-60">
            <main className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-10">{children}</main>
            <footer className="mx-auto max-w-5xl border-t border-stone-200 px-4 pb-24 pt-5 text-xs leading-relaxed text-stone-500 md:px-8 md:pb-10">
              <p>Devnet demo. Test funds only. Canopy Cover is a conditional payout market, not insurance and not financial advice. Payouts depend on the price at expiry and do not prevent liquidation before expiry.</p>
              <p className="mt-1">Markets run on the open-source pm-AMM by Mattdgn (MIT) and settle from Pyth price feeds or attested official data. Built on Solana · pm-AMM · Pyth · Phoenix · Jupiter.</p>
            </footer>
          </div>
        </Providers>
      </body>
    </html>
  );
}
