import type { ReactNode } from "react";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { Nav } from "@/components/Nav";

export const metadata = {
  title: "Canopy — protection against the prices you can't control",
  description: "Conditional payout markets on Solana, settled by Pyth prices. Devnet demo.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <Providers>
          <Nav />
          <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
          <footer className="mx-auto max-w-5xl px-4 pb-10 pt-6 text-xs text-stone-500">
            Devnet demo. Test funds only. Canopy Cover is a conditional payout market, not insurance and not financial advice.
            Markets run on the open-source pm-AMM by Mattdgn (MIT) and settle from Pyth price feeds.
          </footer>
        </Providers>
      </body>
    </html>
  );
}
