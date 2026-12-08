"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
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

function Dropdown({ g, active }: { g: Group; active: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div ref={ref} className="relative" onMouseLeave={() => setOpen(false)}>
      <button type="button" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)}
        className={`flex items-center gap-1 rounded-md px-3 py-1.5 ${active ? "bg-canopy-50 font-medium text-canopy-700" : "text-stone-700 hover:bg-stone-100"}`}>
        {g.label}<span aria-hidden className="text-[10px] text-stone-400">▼</span>
      </button>
      {open && (
        <div className="absolute left-0 top-full z-30 pt-1">
          <div className="w-72 rounded-xl border border-stone-200 bg-white p-1.5 shadow-lg">
            {g.items!.map((i) => (
              <Link key={i.href} href={i.href} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2 hover:bg-stone-50">
                <span className="block text-sm font-medium text-stone-900">{i.label}</span>
                <span className="block text-xs text-stone-500">{i.desc}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function Nav() {
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [path]);
  return (
    <>
    <header className="sticky top-0 z-20 border-b border-stone-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
        <Link href="/" className="flex shrink-0 items-center gap-2 rounded font-semibold text-canopy-900">
          <span aria-hidden className="text-xl">🌳</span> Canopy
          <span className="hidden rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-stone-500 sm:inline">devnet</span>
        </Link>
        <nav aria-label="Main" className="ml-4 hidden items-center gap-1 text-sm md:flex">
          {GROUPS.map((g) => g.items
            ? <Dropdown key={g.label} g={g} active={isActive(path, g)} />
            : (
              <Link key={g.label} href={g.href!} aria-current={isActive(path, g) ? "page" : undefined}
                className={`rounded-md px-3 py-1.5 ${isActive(path, g) ? "bg-canopy-50 font-medium text-canopy-700" : "text-stone-700 hover:bg-stone-100"}`}>
                {g.label}
              </Link>
            ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden sm:inline"><DemoWalletButton label="Try demo" /></span>
          <WalletMultiButton style={{ height: 36, fontSize: 14, padding: "0 12px", borderRadius: 8, background: "#16794a" }} />
          <button type="button" onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-controls="mobile-menu" aria-label={menu ? "Close menu" : "Open menu"}
            className="flex h-9 w-9 items-center justify-center rounded-lg ring-1 ring-stone-300 md:hidden">
            <span aria-hidden className="text-lg leading-none">{menu ? "✕" : "☰"}</span>
          </button>
        </div>
      </div>
      {menu && (
        <nav id="mobile-menu" aria-label="Main" className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-stone-200 bg-white px-4 pb-4 md:hidden">
          <div className="py-3 sm:hidden"><DemoWalletButton label="Try with a demo wallet" /></div>
          {GROUPS.map((g) => (
            <div key={g.label} className="border-b border-stone-100 py-2 last:border-0">
              {g.items ? (
                <>
                  <p className="px-2 pt-1 text-xs font-semibold uppercase tracking-wide text-stone-400">{g.label}</p>
                  {g.items.map((i) => (
                    <Link key={i.href} href={i.href} className={`block rounded-lg px-2 py-2 ${path?.startsWith(i.href) ? "bg-canopy-50 text-canopy-700" : ""}`}>
                      <span className="block font-medium">{i.label}</span>
                      <span className="block text-xs text-stone-500">{i.desc}</span>
                    </Link>
                  ))}
                </>
              ) : (
                <Link href={g.href!} className={`block rounded-lg px-2 py-2 font-medium ${isActive(path, g) ? "bg-canopy-50 text-canopy-700" : ""}`}>{g.label}</Link>
              )}
            </div>
          ))}
        </nav>
      )}
    </header>
      <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <ul className="grid grid-cols-5">
          {GROUPS.map((g) => {
            const on = isActive(path, g);
            return (
              <li key={g.label}>
                <Link href={g.tab} aria-current={on ? "page" : undefined}
                  className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${on ? "font-semibold text-canopy-700" : "text-stone-500"}`}>
                  <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={on ? 2.2 : 1.7} strokeLinecap="round" strokeLinejoin="round"><path d={g.icon} /></svg>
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
