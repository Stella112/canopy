import type { ReactNode } from "react";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { Nav } from "@/components/Nav";

const SITE = process.env.NEXT_PUBLIC_SITE_URL;

export const metadata = {
  ...(SITE ? { metadataBase: new URL(SITE) } : {}),
  title: { default: "Canopy — protection against the prices you can't control", template: "%s · Canopy" },
  description: "Conditional payout markets on Solana, settled by Pyth prices. Devnet demo.",
  openGraph: { title: "Canopy", description: "Protection against the prices you can't control. Conditional payouts on Solana, settled by Pyth. Devnet demo.", type: "website" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <Providers>
          <Nav />
          <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
          <footer className="mx-auto max-w-5xl px-4 pb-24 pt-6 text-xs text-stone-500 md:pb-10">
            Devnet demo. Test funds only. Canopy Cover is a conditional payout market, not insurance and not financial advice.
            Markets run on the open-source pm-AMM by Mattdgn (MIT) and settle from Pyth price feeds.
          </footer>
        </Providers>
      </body>
    </html>
  );
}
