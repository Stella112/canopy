"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import { DemoWalletButton } from "@/components/DemoWalletButton";

// Wallet button touches window → client-only.
const WalletMultiButton = dynamic(() => import("@solana/wallet-adapter-react-ui").then((m) => m.WalletMultiButton), { ssr: false });

const LINKS = [
  { href: "/find", label: "Find" },
  { href: "/protect", label: "Protect" },
  { href: "/explore", label: "Explore" },
  { href: "/pools", label: "Pools" },
  { href: "/perps", label: "Perps" },
  { href: "/guard", label: "Guard" },
  { href: "/lock", label: "Lock" },
  { href: "/portfolio", label: "Portfolio" },
];

export function Nav() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-20 border-b border-stone-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-3 px-4 pt-3 md:flex-nowrap md:py-3">
        <Link href="/" className="order-1 flex shrink-0 items-center gap-2 rounded font-semibold text-canopy-900">
          <span aria-hidden className="text-xl">🌳</span> Canopy
          <span className="hidden rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-stone-500 sm:inline">devnet</span>
        </Link>
        <div className="order-2 ml-auto flex items-center gap-2 md:order-3 md:ml-0">
          <DemoWalletButton label="Try demo" />
          <WalletMultiButton style={{ height: 36, fontSize: 14, padding: "0 12px", borderRadius: 8, background: "#16794a" }} />
        </div>
        <nav aria-label="Main" className="order-3 -mx-4 mt-2 flex w-[calc(100%+2rem)] gap-1 overflow-x-auto px-4 pb-2 text-sm md:order-2 md:mx-0 md:mt-0 md:ml-auto md:w-auto md:overflow-visible md:p-0">
          {LINKS.map((l) => {
            const active = !!path?.startsWith(l.href);
            return (
              <Link key={l.href} href={l.href} aria-current={active ? "page" : undefined}
                className={`shrink-0 rounded-md px-2.5 py-1.5 ${active ? "bg-canopy-50 font-medium text-canopy-700" : "text-stone-600 hover:bg-stone-100"}`}>
                {l.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
