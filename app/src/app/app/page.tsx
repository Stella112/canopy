import Link from "next/link";
import { HeroPrices } from "@/components/HomeLive";
import { MarketsBoard } from "@/components/MarketsBoard";
import { DemoWalletButton } from "@/components/DemoWalletButton";

export const metadata = { title: "Dashboard" };

/** App home (dashboard): live prices and markets. The marketing landing page lives at "/". */
export default function Dashboard() {
  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl tracking-tight">Markets to watch</h1>
        <DemoWalletButton label="No wallet? Try a demo wallet" />
      </div>
      <HeroPrices />
      <MarketsBoard limit={6} />
      <p className="text-sm"><Link href="/explore" className="text-stone-500 hover:text-ivory">All markets →</Link></p>
    </div>
  );
}
