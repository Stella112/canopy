import { JUP_BASE, JUP_CATEGORY, normalize } from "@/lib/jupiter";

// Read-only proxy to Jupiter's Prediction API (GET /events only). Key from env if present (never logged); keyless otherwise (0.5 req/s).
// Responses are cached for 2 minutes so visitors don't hit Jupiter's rate limit.
export const revalidate = 120;
const EXCLUDED = new Set(["sports", "esports", "mentions"]);

const ID = /^[A-Z]+-[0-9A-Za-z]{1,32}$/;

async function byIds(ids: string[], headers: Record<string, string>) {
  const out = [];
  for (const id of ids) {
    const r = await fetch(`${JUP_BASE}/events/${encodeURIComponent(id)}?includeMarkets=true`, { headers, next: { revalidate: 120 } });
    if (!r.ok) continue;
    const e = normalize((await r.json()) as Parameters<typeof normalize>[0]);
    if (e && !EXCLUDED.has(e.category)) out.push(e);
  }
  return out;
}

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const ids = (sp.get("ids") ?? "").split(",").filter((x) => ID.test(x)).slice(0, 6);
  if (ids.length) {
    const headers: Record<string, string> = { accept: "application/json" };
    if (process.env.JUP_API_KEY) headers["x-api-key"] = process.env.JUP_API_KEY;
    try { return Response.json({ events: await byIds(ids, headers), unavailable: false, fetchedAt: new Date().toISOString() }); }
    catch { return Response.json({ events: [], unavailable: true, note: "Jupiter API unreachable" }); }
  }
  const cat = sp.get("category") ?? "Trending";
  const jupCat = JUP_CATEGORY[cat];
  if (cat !== "Trending" && !jupCat) return Response.json({ events: [], unavailable: false });
  const q = cat === "Trending" ? "filter=trending" : `category=${encodeURIComponent(jupCat)}&sortBy=volume&sortDirection=desc`;
  const url = `${JUP_BASE}/events?provider=polymarket&includeMarkets=true&${q}&start=0&end=20`;
  const headers: Record<string, string> = { accept: "application/json" };
  if (process.env.JUP_API_KEY) headers["x-api-key"] = process.env.JUP_API_KEY;
  try {
    const r = await fetch(url, { headers, next: { revalidate: 120 } });
    if (!r.ok) return Response.json({ events: [], unavailable: true, note: `Jupiter API HTTP ${r.status}` });
    const body = (await r.json()) as { data?: unknown[] };
    let events = (body.data ?? [])
      .map((e) => normalize(e as Parameters<typeof normalize>[0]))
      .filter((e) => e !== null && !EXCLUDED.has(e.category)) as NonNullable<ReturnType<typeof normalize>>[];
    if (cat === "AI") events = events.filter((e) => /\b(ai|openai|gpt|chatgpt|anthropic|claude|gemini|llm|grok|xai|deepseek|artificial intelligence)\b/i.test(e.title));
    return Response.json({ events: events.slice(0, 6), unavailable: false, keyed: Boolean(process.env.JUP_API_KEY), fetchedAt: new Date().toISOString() });
  } catch {
    return Response.json({ events: [], unavailable: true, note: "Jupiter API unreachable" });
  }
}
