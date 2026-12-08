/** URL slug → Pyth feed key (config/feeds.json). Only assets with a LIVE devnet feed AND a Phoenix market. */
export const ASSETS: Record<string, { feed: string; name: string; blurb: string }> = {
  gold: { feed: "XAU", name: "Gold", blurb: "Savings, jewellery stock or costs linked to the gold price." },
  sol: { feed: "SOL", name: "Solana (SOL)", blurb: "Holding SOL, earning in SOL, or running a SOL treasury." },
  btc: { feed: "BTC", name: "Bitcoin (BTC)", blurb: "Holding BTC or BTC-backed positions." },
};
