"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";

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
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-semibold text-canopy-900">
          <span aria-hidden className="text-xl">🌳</span> Canopy
          <span className="hidden rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-stone-500 sm:inline">devnet</span>
        </Link>
        <nav className="flex items-center gap-1 text-sm">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href}
              className={`rounded-md px-2.5 py-1.5 ${path?.startsWith(l.href) ? "bg-canopy-50 font-medium text-canopy-700" : "text-stone-600 hover:bg-stone-100"}`}>
              {l.label}
            </Link>
          ))}
        </nav>
        <WalletMultiButton style={{ height: 36, fontSize: 14, padding: "0 12px", borderRadius: 8, background: "#16794a" }} />
      </div>
    </header>
  );
}
