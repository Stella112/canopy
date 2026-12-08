// Jupiter Prediction Market API — READ-ONLY (docs/spikes/S8-jupiter.md, FACTS P6/P7).
// Canopy never calls POST /orders, DELETE /positions or claim endpoints (needs "APPROVE JUPITER LIVE").
export const JUP_BASE = "https://api.jup.ag/prediction/v1";
export const JUP_PRODUCT_URL = "https://jup.ag/prediction"; // documented product page; no per-event URL pattern is documented

/** Canopy discovery categories → Jupiter `category` values (seen in the API's category list). */
export const JUP_CATEGORY: Record<string, string> = {
  Economy: "economics", Crypto: "crypto", Technology: "tech", AI: "tech", Culture: "culture", World: "politics",
};

export interface ExtOutcome { marketId: string; title: string; yes: number | null; no: number | null; closeTime: number | null }
export interface ExtEvent {
  eventId: string; title: string; category: string; provider: string; imageUrl: string | null;
  closeTime: string | null; volumeUsd: number | null; outcomes: ExtOutcome[];
}

// Culture/safety filter (paste §1): hide deaths, health, private relationships, private individuals, crime.
const BLOCK = /\b(die|dies|died|death|dead|deaths|kill|killed|assassinat\w*|health|hospital\w*|cancer|illness|sick|pregnan\w*|baby|divorce\w*|dating|engaged|engagement|married|marry|wedding|breakup|affair|girlfriend|boyfriend|arrest\w*|jail|prison|indict\w*|sentenc\w*|rehab|overdose|suicide|funeral|jesus|christ|rapture|antichrist)\b/i;
export const isAllowed = (text: string) => !BLOCK.test(text);

const microUsd = (v: unknown): number | null => {
  const n = typeof v === "string" || typeof v === "number" ? Number(v) : NaN;
  return Number.isFinite(n) ? n / 1_000_000 : null;
};

interface RawMarket { marketId: string; title: string; status: string; closeTime?: number; provider?: string; pricing?: Record<string, unknown> }
interface RawEvent {
  eventId: string; isActive: boolean; category: string; volumeUsd?: string; markets?: RawMarket[];
  metadata?: { title?: string; imageUrl?: string; closeTime?: string };
}

export function normalize(raw: RawEvent): ExtEvent | null {
  const title = raw.metadata?.title ?? "";
  if (!raw.isActive || !title || !isAllowed(title)) return null;
  const outcomes = (raw.markets ?? [])
    .filter((m) => m.status === "open" && isAllowed(m.title ?? ""))
    .map((m) => ({ marketId: m.marketId, title: m.title, yes: microUsd(m.pricing?.buyYesPriceUsd), no: microUsd(m.pricing?.buyNoPriceUsd), closeTime: m.closeTime ?? null }))
    .filter((o) => o.yes !== null);
  if (!outcomes.length) return null; // only real markets with real prices
  return {
    eventId: raw.eventId, title, category: raw.category, provider: raw.markets?.[0]?.provider ?? "polymarket",
    imageUrl: raw.metadata?.imageUrl ?? null, closeTime: raw.metadata?.closeTime ?? null,
    volumeUsd: microUsd(raw.volumeUsd), outcomes: outcomes.sort((a, b) => (b.yes ?? 0) - (a.yes ?? 0)).slice(0, 3),
  };
}
