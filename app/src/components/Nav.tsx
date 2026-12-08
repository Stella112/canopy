"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Wordmark } from "@/components/Wordmark";
import { DemoWalletButton } from "@/components/DemoWalletButton";

// Wallet button touches window → client-only.
const WalletMultiButton = dynamic(() => import("@solana/wallet-adapter-react-ui").then((m) => m.WalletMultiButton), { ssr: false });

type Item = { href: string; label: string; desc: string };
type Group = { label: string; match: string[]; href?: string; items?: Item[]; tab: string; icon: string };

// Five top-level entries. `match` decides which entry is highlighted for nested routes.
const GROUPS: Group[] = [
  { label: "Explore", tab: "/app", icon: "M4 19V9m6 10V5m6 14v-7m4 7H3", match: ["/app", "/explore", "/market", "/asset", "/economy"], items: [
    { href: "/app", label: "For you", desc: "Featured and trending markets" },
    { href: "/explore", label: "All markets", desc: "Canopy markets and external markets by category" },
    { href: "/asset/gold", label: "Gold", desc: "Strike ladder, Phoenix GOLD, protect a position" },
    { href: "/asset/sol", label: "Solana", desc: "Strike ladder, Phoenix SOL, protect a position" },
    { href: "/asset/btc", label: "Bitcoin", desc: "Strike ladder, Phoenix BTC, protect a position" },
  ] },
  { label: "Perps", tab: "/perps", icon: "M3 17l6-6 4 4 8-8m0 0h-5m5 0v5", match: ["/perps", "/lock", "/guard"], items: [
    { href: "/perps", label: "Perp markets", desc: "Phoenix markets with their predictions, hedge and protection" },
    { href: "/perps/protected", label: "Protected Perps", desc: "Your perp, its cover and alerts on one screen" },
    { href: "/lock", label: "Lock", desc: "Size a hedge, view Phoenix markets" },
    { href: "/guard", label: "Guard", desc: "Telegram alerts near liquidation or expiry" },
  ] },
  { label: "Protect", tab: "/protect", icon: "M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z", match: ["/protect", "/find", "/local"], items: [
    { href: "/protect", label: "Protect a position", desc: "3 steps to a cover with a live quote" },
    { href: "/find", label: "Find protection", desc: "Say what worries you, see what fits" },
    { href: "/local", label: "Canopy Local", desc: "Fuel and currency risk in your country" },
  ] },
  { label: "Together", tab: "/pools", icon: "M8 11a3 3 0 100-6 3 3 0 000 6zm8 0a3 3 0 100-6 3 3 0 000 6zM2 20c0-3 3-5 6-5s6 2 6 5m0-5c1-.6 2-.9 3-.9 3 0 5 2 5 5", match: ["/pools", "/pool", "/circle", "/request"], items: [
    { href: "/pools", label: "Together", desc: "Predict together, Circles, Pools, share cards" },
    { href: "/circle", label: "Circles", desc: "Interest groups with a shared watchlist" },
    { href: "/request", label: "Request a market", desc: "Suggest a market and share the request" },
  ] },
  { label: "Portfolio", tab: "/portfolio", icon: "M4 7h16v12H4zM8 7V5h8v2", match: ["/portfolio", "/card"], href: "/portfolio" },
];

const isActive = (path: string | null, g: Group) => !!path && g.match.some((m) => path === m || path.startsWith(m + "/") || path.startsWith(m + "?"));

const EXTRA: Item[] = [
  { href: "/connect", label: "Connect your AI", desc: "SDK and MCP server" },
  { href: "/shield", label: "Shield", desc: "Post-quantum signed settlement receipts" },
];

const WALLET_STYLE = { height: 34, fontSize: 13, padding: "0 14px", borderRadius: 999, background: "#174c36", color: "#ffffff", fontWeight: 500 } as const;

/** Era-style chrome: wordmark row, one row of section tabs, and a sub-tab row for the current section only. */
export function Nav() {
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [path]);
  if (path === "/") return null; // the landing page has its own header
  const current = GROUPS.find((g) => isActive(path, g)) ?? (EXTRA.some((e) => path?.startsWith(e.href)) ? { label: "More", items: EXTRA } as Group : undefined);
  const tabs = [...GROUPS.map((g) => ({ label: g.label, href: g.tab, on: isActive(path, g) })), { label: "More", href: "/connect", on: !!path?.startsWith("/connect") || !!path?.startsWith("/shield") }];
  return (
    <>
    <header className="sticky top-0 z-20 border-b border-stone-200 bg-canvas/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 pt-4 md:px-8">
        <Link href="/app" className="flex items-baseline gap-3 rounded">
          <Wordmark />
          
        </Link>
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden md:inline"><DemoWalletButton label="Try demo" /></span>
          <Link href="/connect" className="text-sm text-stone-500 md:hidden">More</Link>
          <WalletMultiButton style={WALLET_STYLE} />
        </div>
      </div>
      <nav aria-label="Main" className="mx-auto hidden max-w-6xl overflow-x-auto md:block px-4 [scrollbar-width:none] md:px-8">
        <ul className="flex gap-6 pt-3 text-sm">
          {tabs.map((t) => (
            <li key={t.label}><Link href={t.href} aria-current={t.on ? "page" : undefined}
              className={`block whitespace-nowrap border-b-2 pb-2.5 ${t.on ? "border-ivory text-ivory" : "border-transparent text-stone-500 hover:text-ivory"}`}>{t.label}</Link></li>
          ))}
        </ul>
      </nav>
      {current?.items && (
        <nav aria-label="Section" className="border-t border-stone-200">
          <ul className="mx-auto flex max-w-6xl gap-5 overflow-x-auto px-4 py-2.5 text-[13px] [scrollbar-width:none] md:px-8">
            {current.items.map((i) => (
              <li key={i.href}><Link href={i.href} aria-current={path === i.href ? "page" : undefined}
                className={`whitespace-nowrap ${path === i.href ? "text-ivory" : "text-stone-500 hover:text-ivory"}`}>{i.label}</Link></li>
            ))}
          </ul>
        </nav>
      )}
    </header>
    <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <ul className="grid grid-cols-5">
        {GROUPS.map((g) => {
          const a = isActive(path, g);
          return (
            <li key={g.label}><Link href={g.tab} aria-current={a ? "page" : undefined}
              className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${a ? "font-semibold text-canopy-600" : "text-stone-500"}`}>
              <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={a ? 2.2 : 1.7} strokeLinecap="round" strokeLinejoin="round"><path d={g.icon} /></svg>
              {g.label}</Link></li>
          );
        })}
      </ul>
    </nav>
    </>
  );
}
