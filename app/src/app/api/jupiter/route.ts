import { JUP_BASE, JUP_CATEGORY, normalize } from "@/lib/jupiter";

// Read-only proxy to Jupiter's Prediction API (GET /events only). Key from env if present (never logged); keyless otherwise (0.5 req/s).
// Responses are cached for 2 minutes so visitors don't hit Jupiter's rate limit.
export const revalidate = 120;
const EXCLUDED = new Set(["sports", "esports", "mentions"]);

export async function GET(req: Request) {
  const cat = new URL(req.url).searchParams.get("category") ?? "Trending";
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
