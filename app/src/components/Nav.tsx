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
  { label: "Markets", tab: "/explore", icon: "M4 19V9m6 10V5m6 14v-7m4 7H3", match: ["/explore", "/market", "/asset"], items: [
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
  { href: "/shield", label: "Canopy Shield", desc: "Post-quantum signed settlement receipts" },
];

const WALLET_STYLE = { height: 36, fontSize: 14, padding: "0 12px", borderRadius: 8, background: "#c6efb7", color: "#101713" } as const;

function SideLink({ href, label, on, strong }: { href: string; label: string; on: boolean; strong?: boolean }) {
  return (
    <Link href={href} aria-current={on ? "page" : undefined}
      className={`block rounded-md px-3 py-1.5 text-sm transition ${on ? "bg-forest text-ivory" : strong ? "text-ivory hover:bg-stone-100" : "text-stone-500 hover:bg-stone-100 hover:text-ivory"}`}>
      {label}
    </Link>
  );
}

export function Nav() {
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [path]);
  const on = (h: string) => path === h || (h !== "/" && !!path?.startsWith(h + "/"));
  return (
    <>
    {/* Desktop: compact sidebar */}
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-stone-200 bg-canvas md:flex">
      <div className="flex items-center gap-2 px-5 pb-4 pt-5">
        <Link href="/" className="rounded"><Wordmark /></Link>
        <span className="rounded border border-stone-300 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-stone-500">devnet</span>
      </div>
      <nav aria-label="Main" className="flex-1 space-y-4 overflow-y-auto px-3 pb-4 [scrollbar-width:thin]">
        {GROUPS.map((g) => (
          <div key={g.label}>
            {g.items ? (
              <>
                <p className={`px-3 pb-1 text-[11px] font-medium uppercase tracking-wider ${isActive(path, g) ? "text-mint" : "text-stone-400"}`}>{g.label}</p>
                {g.items.map((i) => <SideLink key={i.href} href={i.href} label={i.label} on={path === i.href} />)}
              </>
            ) : <SideLink href={g.href!} label={g.label} on={isActive(path, g)} strong />}
          </div>
        ))}
        <div>
          <p className="px-3 pb-1 text-[11px] font-medium uppercase tracking-wider text-stone-400">Developers</p>
          {EXTRA.map((i) => <SideLink key={i.href} href={i.href} label={i.label} on={on(i.href)} />)}
        </div>
      </nav>
      <div className="space-y-2 border-t border-stone-200 p-4">
        <WalletMultiButton style={{ ...WALLET_STYLE, width: "100%", justifyContent: "center" }} />
        <DemoWalletButton label="Try demo wallet" />
      </div>
    </aside>

    {/* Mobile: top bar + menu */}
    <header className="sticky top-0 z-20 border-b border-stone-200 bg-canvas/90 backdrop-blur md:hidden">
      <div className="flex items-center gap-3 px-4 py-3">
        <Link href="/" className="rounded"><Wordmark size="text-lg" /></Link>
        <div className="ml-auto flex items-center gap-2">
          <WalletMultiButton style={WALLET_STYLE} />
          <button type="button" onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-controls="mobile-menu" aria-label={menu ? "Close menu" : "Open menu"}
            className="flex h-9 w-9 items-center justify-center rounded-lg ring-1 ring-stone-300">
            <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">{menu ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}</svg>
          </button>
        </div>
      </div>
      {menu && (
        <nav id="mobile-menu" aria-label="Main" className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-stone-200 bg-canvas px-4 pb-4">
          <div className="py-3"><DemoWalletButton label="Try with a demo wallet" /></div>
          {[...GROUPS, { label: "Developers", match: [], tab: "/connect", icon: "", items: EXTRA } as Group].map((g) => (
            <div key={g.label} className="border-b border-stone-100 py-2 last:border-0">
              {g.items ? (
                <>
                  <p className="px-2 pt-1 text-[11px] font-medium uppercase tracking-wider text-stone-400">{g.label}</p>
                  {g.items.map((i) => (
                    <Link key={i.href} href={i.href} className={`block rounded-lg px-2 py-2 ${path === i.href ? "bg-forest" : ""}`}>
                      <span className="block font-medium">{i.label}</span>
                      <span className="block text-xs text-stone-500">{i.desc}</span>
                    </Link>
                  ))}
                </>
              ) : (
                <Link href={g.href!} className={`block rounded-lg px-2 py-2 font-medium ${isActive(path, g) ? "bg-forest" : ""}`}>{g.label}</Link>
              )}
            </div>
          ))}
        </nav>
      )}
    </header>
      <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-canvas/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <ul className="grid grid-cols-5">
          {GROUPS.map((g) => {
            const a = isActive(path, g);
            return (
              <li key={g.label}>
                <Link href={g.tab} aria-current={a ? "page" : undefined}
                  className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${a ? "font-semibold text-mint" : "text-stone-500"}`}>
                  <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={a ? 2.2 : 1.7} strokeLinecap="round" strokeLinejoin="round"><path d={g.icon} /></svg>
                  {g.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
