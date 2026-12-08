// Canopy SDK: a thin, read-only facade over the same modules the Canopy app uses (app/src/lib/*).
// No business logic is re-implemented here: decoding, quotes (pm-AMM simulation), sizing, ladders, fuel and hedge
// maths all come from the app's own code. External data (Jupiter, Phoenix) goes through the Canopy app's public API
// routes, so no third-party API key is needed by SDK users. Devnet only. Nothing here signs or sends a transaction.
import { createHash } from "node:crypto";
import { Connection, PublicKey } from "@solana/web3.js";
import {
  CFG, FEEDS, RPC_URL, fetchCoverMarket, fetchCoverMarkets, fetchPythPrice, pdasFromMarket, quoteBuy, ruleText, toNum, explorerAddr,
  type CoverMarket, type Side,
} from "@/lib/canopy";
import { asCover, countryName, econCondition, econQuestion, fetchEconMarkets, fmtEcon, fmtScaled, type EconMarket } from "@/lib/economy";
import { question as coverQuestion } from "@/lib/marketSummary";
import { findLadder } from "@/lib/ladder";
import { lossAt, quoteForPayout } from "@/lib/sizing";
import { fuelExposure } from "@/lib/fuel";
import { distancePct, hedgePlan, type HedgeInput } from "@/lib/hedge";
import { payoffSeries, type PayoffInput } from "@/lib/payoff";
import { walletBalances, mintIndex } from "@/lib/portfolio";
import type { ExtEvent } from "@/lib/jupiter";
import countries from "@/config/countries.json";
import { fetchOpinions } from "@/lib/opinions";
import { TRUSTED_KEYS, receiptHash, verifyReceipt, type Envelope } from "@/lib/shield";
import { fetchLpSplit, fetchPriceImpact, fetchTradeStats } from "@/lib/health";

export const DEFAULT_API_BASE = "https://canopy-six-ochre.vercel.app";
export const NETWORK = "devnet" as const;

export interface CanopyOptions { rpcUrl?: string; apiBase?: string }

const usdc = (raw: bigint) => Number(raw) / 1e6;

/** Plain-JSON view of a native (Pyth-settled) Canopy market. */
export function describeCover(m: CoverMarket) {
  return {
    kind: "native-price" as const,
    address: m.address.toBase58(),
    pmMarket: m.pmMarket.toBase58(),
    question: coverQuestion(m),
    asset: m.feed?.label ?? null,
    feedKey: m.feed?.key ?? null,
    comparator: m.comparator === 0 ? "BELOW" : "ABOVE",
    strike: toNum(m.strike, m.expo),
    expiry: new Date(m.expiry * 1000).toISOString(),
    status: m.status,
    yesWon: m.status === "RESOLVED" ? m.yesWon : null,
    resolvedPrice: m.status === "RESOLVED" ? toNum(m.resolvedPrice, m.expo) : null,
    rule: ruleText(m),
    explorer: explorerAddr(m.address.toBase58()),
  };
}

/** Plain-JSON view of a Canopy Economy (official-data, attested) market. */
export function describeEconomy(e: EconMarket) {
  return {
    kind: "native-economy" as const,
    address: e.address.toBase58(),
    pmMarket: e.pmMarket.toBase58(),
    question: econQuestion(e),
    condition: econCondition(e),
    country: e.country,
    countryName: countryName(e.country),
    indicator: e.indicator,
    period: e.period,
    threshold: fmtEcon(e, e.threshold),
    closes: new Date(e.closeTs * 1000).toISOString(),
    resolveDeadline: new Date(e.resolveDeadline * 1000).toISOString(),
    officialSource: e.sourceUrl,
    status: e.status,
    yesWon: e.status === "RESOLVED" ? e.yesWon : null,
    attestedValue: e.status === "RESOLVED" ? fmtEcon(e, e.attestedValue) : null,
    evidenceUrl: e.evidenceUrl || null,
    label: e.label,
    trust: "Settled by Canopy's attester key submitting the published figure; the program applies the stored rule. No dispute window.",
  };
}

export function createCanopy(opts: CanopyOptions = {}) {
  const conn = new Connection(opts.rpcUrl ?? RPC_URL, "confirmed");
  const api = (opts.apiBase ?? DEFAULT_API_BASE).replace(/\/$/, "");
  const quoteOwner = new PublicKey(CFG.quoteWallet);

  async function getJson<T>(path: string): Promise<T> {
    const r = await fetch(`${api}${path}`);
    if (!r.ok) throw new Error(`Canopy API ${path} → HTTP ${r.status}`);
    return (await r.json()) as T;
  }

  const sdk = {
    network: NETWORK,
    feeds: () => FEEDS.map((f) => ({ key: f.key, label: f.label, category: f.category })),

    /** All Canopy price markets on devnet (open and settled). */
    async listNativeMarkets(filter: { status?: string; feedKey?: string } = {}) {
      const all = await fetchCoverMarkets(conn);
      return all
        .filter((m) => (!filter.status || m.status === filter.status) && (!filter.feedKey || m.feed?.key === filter.feedKey))
        .sort((a, b) => b.expiry - a.expiry)
        .map(describeCover);
    },

    /** Canopy Economy markets, optionally for one country (ISO code, e.g. "GB"). */
    async listEconomyMarkets(filter: { country?: string } = {}) {
      const all = await fetchEconMarkets(conn);
      return all.filter((e) => !filter.country || e.country === filter.country.toUpperCase()).map(describeEconomy);
    },

    /** One market by its Cover-market address or pm-AMM market address (native price or economy). */
    async getMarket(address: string) {
      const pk = new PublicKey(address);
      const cover = await fetchCoverMarket(conn, pk).catch(() => null);
      if (cover) return describeCover(cover);
      const econ = (await fetchEconMarkets(conn)).find((e) => e.pmMarket.equals(pk) || e.address.equals(pk));
      if (econ) return describeEconomy(econ);
      const byPm = (await fetchCoverMarkets(conn)).find((m) => m.pmMarket.equals(pk));
      return byPm ? describeCover(byPm) : null;
    },

    /** Live pm-AMM quote: simulates the exact buy transaction (no formula). Amount in test-USDC. */
    async quote(pmMarket: string, side: Side, amountUsdc: number) {
      const raw = BigInt(Math.round(amountUsdc * 1e6));
      const q = await quoteBuy(conn, quoteOwner, pdasFromMarket(new PublicKey(pmMarket)), side, raw);
      return { side, pay: usdc(q.payRaw), tokensOut: usdc(q.outRaw), pricePerDollarPayout: q.pricePerDollar, note: "Simulated on devnet against seeded demo liquidity; a market price, not a reliable probability." };
    },

    /** Smart Cover ladder: open markets on one feed and direction at stepped strikes, each quoted live. */
    async smartCover(feedKey: string, direction: "BELOW" | "ABOVE", payPerRungUsdc = 10) {
      const rungs = findLadder(await fetchCoverMarkets(conn), feedKey, direction === "BELOW" ? 0 : 1, Math.floor(Date.now() / 1000));
      return Promise.all(rungs.map(async (m) => ({ ...describeCover(m), quote: await sdk.quote(m.pmMarket.toBase58(), "YES", payPerRungUsdc).catch((e: Error) => ({ error: e.message })) })));
    },

    /**
     * Protection quote: loss at the feared price (sizing.lossAt), then the cheapest open market on that feed that pays
     * at the feared price, quoted for a payout equal to that loss (sizing.quoteForPayout, live simulation).
     */
    async quoteProtection(i: { feedKey: string; exposureUsd: number; fearedPrice: number; hurtsWhen: "falls" | "rises" }) {
      const feed = FEEDS.find((f) => f.key === i.feedKey);
      if (!feed) throw new Error(`Unknown feed ${i.feedKey}. Known: ${FEEDS.map((f) => f.key).join(", ")}`);
      const px = await fetchPythPrice(conn, feed);
      if (!px) throw new Error("No Pyth price on devnet for this feed right now");
      const spot = toNum(px.price, px.expo);
      const loss = lossAt(i.exposureUsd, spot, i.fearedPrice, i.hurtsWhen);
      if (loss <= 0) return { spot, loss: 0, message: "No loss at that price in the direction that hurts you." };
      const cmp: 0 | 1 = i.hurtsWhen === "falls" ? 0 : 1;
      const now = Date.now() / 1000;
      const pays = (m: CoverMarket) => (cmp === 0 ? i.fearedPrice < toNum(m.strike, m.expo) : i.fearedPrice > toNum(m.strike, m.expo));
      const cands = (await fetchCoverMarkets(conn)).filter((m) => m.feed?.key === i.feedKey && m.comparator === cmp && m.status === "OPEN" && m.expiry > now + 60 && pays(m));
      if (!cands.length) return { spot, loss, market: null, message: "No open Canopy market pays at that price. Create one in the app (/protect) or request it." };
      const target = BigInt(Math.round(loss * 1e6));
      // Strike closest to the feared price first (the cheapest market that still pays there); quoted one at a time
      // to stay inside public-RPC rate limits; the first successful live quote is returned.
      cands.sort((a, b) => Math.abs(toNum(a.strike, a.expo) - i.fearedPrice) - Math.abs(toNum(b.strike, b.expo) - i.fearedPrice));
      for (const m of cands.slice(0, 3)) {
        const q = await quoteForPayout(conn, pdasFromMarket(m.pmMarket), target).catch(() => null);
        if (q) return { spot, loss, market: describeCover(m), premium: usdc(q.payRaw), payoutIfTrue: usdc(q.outRaw), disclaimer: "Conditional payout market, not insurance. Pays at expiry only; does not prevent earlier liquidation. Devnet, test funds." };
      }
      return { spot, loss, market: null, message: "Quotes failed for the candidate markets." };
    },

    /** Fuel-cost exposure from the user's own numbers (no built-in prices). */
    fuelExposure: (units: number, pricePerUnit: number, increasePct: number) => fuelExposure({ units, pricePerUnit, increasePct }),
    /** Inflation exposure on a monthly spend: the same arithmetic with one "unit" = the monthly spend. */
    inflationExposure: (monthlySpend: number, inflationPct: number) => fuelExposure({ units: 1, pricePerUnit: monthlySpend, increasePct: inflationPct }),

    /** Perp position analysis: distance to liquidation, and payoff at expiry with/without a cover (user's numbers + optional quote). */
    analyzePerp(i: { side: "L" | "S"; size: number; entry: number; price: number; liq?: number; cover?: Omit<PayoffInput, "side" | "size" | "entry" | "liq"> }) {
      const liq = i.liq ?? null;
      const out: Record<string, unknown> = { liquidationDistancePct: liq ? distancePct(i.side, i.price, liq) : null };
      if (i.cover) {
        const p: PayoffInput = { side: i.side, size: i.size, entry: i.entry, liq, ...i.cover };
        const lo = Math.min(i.price, i.cover.strike) * 0.8, hi = Math.max(i.price, i.cover.strike) * 1.2;
        out.payoff = payoffSeries(p, lo, hi, 9);
        out.note = "Result at expiry only. Excludes funding, fees, slippage and earlier liquidation.";
      }
      return out;
    },
    hedgePlan: (i: HedgeInput) => hedgePlan(i),

    /** Phoenix perp markets (mainnet, read-only, via the Canopy API). */
    phoenixMarkets: (symbols = ["SOL", "BTC", "GOLD", "WTIOIL", "EURUSD"]) => getJson<unknown>(`/api/phoenix?q=markets&symbols=${symbols.join(",")}`),
    /** A wallet's Phoenix positions (read-only, no signing). */
    phoenixPositions: (authority: string) => getJson<unknown>(`/api/phoenix?q=trader&authority=${new PublicKey(authority).toBase58()}`),

    /** External prediction markets via Jupiter (Polymarket-sourced), read-only. Never Canopy markets. */
    externalMarkets: (category = "Trending") => getJson<{ events: ExtEvent[]; unavailable?: boolean }>(`/api/jupiter?category=${encodeURIComponent(category)}`)
      .then((r) => ({ source: "Jupiter Prediction API (Polymarket), read-only, trade on the original venue where eligible", ...r })),

    /** Search native (price + economy) and external markets by text. */
    async searchMarkets(text: string, opts2: { includeExternal?: boolean; category?: string } = {}) {
      const t = text.toLowerCase();
      const hit = (s: string) => s.toLowerCase().includes(t);
      const [nat, eco] = await Promise.all([sdk.listNativeMarkets(), sdk.listEconomyMarkets()]);
      const native = [...nat.filter((m) => hit(m.question) || hit(m.asset ?? "")), ...eco.filter((e) => hit(e.question) || hit(e.countryName) || hit(e.indicator))];
      let external: ExtEvent[] = [];
      if (opts2.includeExternal !== false) {
        const r = await sdk.externalMarkets(opts2.category ?? "Trending").catch(() => ({ events: [] as ExtEvent[] }));
        external = (r.events ?? []).filter((e) => hit(JSON.stringify(e)));
      }
      return { native, external };
    },

    /** Free community opinions (YES/NO, one per wallet) on a market. Sentiment only: never a price or volume. */
    async opinions(pmMarket: string) {
      const t = await fetchOpinions(conn, new PublicKey(pmMarket));
      return { yes: t.yes, no: t.no, wallets: t.total, note: "Community opinion recorded free on devnet. Not a market price, not volume." };
    },

    /** Market health from devnet: liquidity split (Canopy seed vs other LPs), trades and volume, and the AMM's price impact (1 vs 100 test-USDC, simulated). */
    async marketHealth(pmMarket: string) {
      const pk = new PublicKey(pmMarket);
      const usd = (raw: bigint) => Number(raw) / 1e6;
      const lp = await fetchLpSplit(conn, pk);
      const tr = await fetchTradeStats(conn, pk);
      const pi = await fetchPriceImpact(conn, pk).catch((e) => ({ error: e instanceof Error ? e.message : String(e) }));
      return {
        liquidity: { totalUsdc: usd(lp.canopyRaw + lp.otherRaw), canopySeedUsdc: usd(lp.canopyRaw), otherLpUsdc: usd(lp.otherRaw), otherLps: lp.otherLps },
        trades: { count: tr.trades, volumeUsdc: usd(tr.volumeRaw), txScanned: tr.txScanned },
        priceImpact: "error" in pi ? pi : { per1Usdc: pi.smallPerDollar, per100Usdc: pi.largePerDollar, impactPct: pi.impactPct },
        note: "Devnet test-USDC. Canopy seed is Canopy's admin wallet. Price impact is a simulated buy; no funds move.",
      };
    },

    /** Canopy Shield: published ML-DSA-65 signed settlement receipts (from the app's /shield/receipts.json). */
    async shieldReceipts(market?: string): Promise<Envelope[]> {
      const r = await fetch(`${api}/shield/receipts.json`);
      if (!r.ok) throw new Error(`receipts: HTTP ${r.status}`);
      const all = (await r.json()) as Envelope[];
      return market ? all.filter((e) => e.body.market === market || e.body.canopyMarket === market) : all;
    },

    /** Verify a Shield receipt offline against Canopy's trusted public keys. Proves integrity + signer, not that the figure is correct. */
    verifyReceipt(env: Envelope) {
      const v = verifyReceipt(env);
      return { ...v, keyId: env?.keyId, trustedKeys: TRUSTED_KEYS.map((k) => k.keyId),
        note: "A valid signature proves this receipt was signed by Canopy Shield's key and not altered. It does not prove the published figure is correct, and it is not on-chain authorization." };
    },
    receiptHash: (env: Envelope) => receiptHash(env.body),

    /** Country config: local risks, official sources, what is allowed (no prices). */
    countries: () => countries.countries.map((c) => ({ code: c.code, name: c.name, currency: c.currency, risks: c.risks, sources: c.sources, phoenixAllowed: c.phoenixAllowed, jupiterLinkAllowed: c.jupiterLinkAllowed })),

    /** Wallet's Canopy positions (YES/NO token balances across native markets). */
    async portfolio(wallet: string) {
      const owner = new PublicKey(wallet);
      const cover = await fetchCoverMarkets(conn);
      const econ = await fetchEconMarkets(conn);
      const all = [...cover, ...econ.map(asCover)];
      const [bal, idx] = [await walletBalances(conn, owner), mintIndex(all)];
      const out: { market: string; question: string; side: string; tokens: number; status: string; claimable: boolean }[] = [];
      for (const [mint, amount] of bal) {
        const leg = idx.get(mint);
        if (!leg || amount === 0n) continue;
        const e = econ.find((x) => x.pmMarket.equals(leg.market.pmMarket));
        const status = e ? e.status : leg.market.status;
        const yesWon = e ? e.yesWon : leg.market.yesWon;
        out.push({ market: leg.market.pmMarket.toBase58(), question: e ? econQuestion(e) : coverQuestion(leg.market), side: leg.side, tokens: usdc(amount), status,
          claimable: status === "RESOLVED" && (leg.side === "YES") === yesWon });
      }
      return { wallet, testUsdc: usdc(bal.get(CFG.collateralMint ?? "") ?? 0n), positions: out };
    },

    /**
     * Settlement evidence check. Economy: re-applies the stored rule to the attested figure and re-computes the evidence
     * hash (sha256("<evidenceUrl>|<figure>")). Price markets: the Pyth price and publish time recorded on-chain at settlement.
     */
    async verifySettlement(address: string) {
      const pk = new PublicKey(address);
      const econ = (await fetchEconMarkets(conn)).find((e) => e.pmMarket.equals(pk) || e.address.equals(pk));
      if (econ) {
        if (econ.status !== "RESOLVED") return { kind: "economy", status: econ.status, settled: false };
        const v = econ.attestedValue, t = econ.threshold;
        const expectedYes = econ.comparator === 1 ? v > t : v < t;
        const fig = fmtScaled(v, econ.decimals);
        const recomputed = createHash("sha256").update(`${econ.evidenceUrl}|${fig}`).digest("hex");
        return {
          kind: "economy", settled: true, question: econQuestion(econ), attestedValue: fmtEcon(econ, v), threshold: fmtEcon(econ, t),
          outcomeOnChain: econ.yesWon ? "YES" : "NO", ruleAppliedLocally: expectedYes ? "YES" : "NO", ruleConsistent: expectedYes === econ.yesWon,
          evidenceUrl: econ.evidenceUrl, evidenceHashOnChain: econ.evidenceHash, evidenceHashRecomputed: recomputed, evidenceHashMatches: recomputed === econ.evidenceHash,
          attestedAt: new Date(econ.attestedAt * 1000).toISOString(), officialSource: econ.sourceUrl,
          trust: "The figure was submitted by Canopy's attester key; check it against the official source. No dispute window.",
        };
      }
      const m = (await fetchCoverMarket(conn, pk).catch(() => null)) ?? (await fetchCoverMarkets(conn)).find((x) => x.pmMarket.equals(pk));
      if (!m) return { error: "Not a Canopy market" };
      if (m.status !== "RESOLVED") return { kind: "price", status: m.status, settled: false };
      const price = toNum(m.resolvedPrice, m.expo), strike = toNum(m.strike, m.expo);
      const expectedYes = m.comparator === 0 ? price < strike : price > strike;
      return {
        kind: "price", settled: true, question: coverQuestion(m), pythPrice: price, pythConf: toNum(m.resolvedConf, m.expo),
        pythPublishTime: new Date(m.resolvedPublishTime * 1000).toISOString(), expiry: new Date(m.expiry * 1000).toISOString(),
        windowSecs: m.windowSecs, outcomeOnChain: m.yesWon ? "YES" : "NO", ruleAppliedLocally: expectedYes ? "YES" : "NO", ruleConsistent: expectedYes === m.yesWon,
        publishTimeInWindow: m.resolvedPublishTime >= m.expiry && m.resolvedPublishTime <= m.expiry + m.windowSecs,
      };
    },
  };
  return sdk;
}

export type Canopy = ReturnType<typeof createCanopy>;
