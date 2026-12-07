// Read-only proxy to Phoenix's public HTTP API (mainnet). Allowlisted routes only; no auth, no signing.
// Routes from @ellipsis-labs/rise 0.13.0 source (docs/spikes/S3.md §1).
const API = "https://perp-api.phoenix.trade";
const SYMBOL = /^[A-Z0-9]{1,16}$/;
const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

async function upstream(path: string) {
  const r = await fetch(`${API}${path}`, { cache: "no-store", headers: { accept: "application/json" } });
  if (!r.ok) throw new Error(`Phoenix ${path} → HTTP ${r.status}`);
  return r.json();
}

interface RawMarket {
  symbol: string; marketStatus: string; marketPubkey: string; takerFee: number; makerFee: number;
  leverageTiers?: { maxLeverage: number }[]; fundingIntervalSeconds?: number; metadata?: { name?: string; assetClass?: string };
}

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  try {
    switch (q.get("q")) {
      case "markets": {
        const want = (q.get("symbols") ?? "").split(",").filter((s) => SYMBOL.test(s));
        const all = (await upstream("/v1/view/exchange/markets")) as RawMarket[];
        const rows = all.filter((m) => !want.length || want.includes(m.symbol)).map((m) => ({
          symbol: m.symbol, name: m.metadata?.name ?? m.symbol, assetClass: m.metadata?.assetClass ?? null,
          status: m.marketStatus, marketPubkey: m.marketPubkey, takerFee: m.takerFee, makerFee: m.makerFee,
          maxLeverage: m.leverageTiers?.[0]?.maxLeverage ?? null, fundingIntervalSeconds: m.fundingIntervalSeconds ?? null,
        }));
        return Response.json({ markets: rows, fetchedAt: new Date().toISOString() });
      }
      case "stats": {
        const s = q.get("symbol") ?? "";
        if (!SYMBOL.test(s)) return Response.json({ error: "bad symbol" }, { status: 400 });
        const j = await upstream(`/v1/market/${s}/stats`);
        const last = Array.isArray(j?.stats) && j.stats.length ? j.stats[j.stats.length - 1] : null;
        return Response.json({ symbol: s, last });
      }
      case "trader": {
        const a = q.get("authority") ?? "";
        if (!ADDRESS.test(a)) return Response.json({ error: "bad address" }, { status: 400 });
        return Response.json(await upstream(`/v1/trader/state/${a}`));
      }
      default:
        return Response.json({ error: "unknown query" }, { status: 400 });
    }
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
