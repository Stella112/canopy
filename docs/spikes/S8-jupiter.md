# S8 — Jupiter Prediction Market API (read-only) — Tue 8 Dec 2026 ~10:05 WAT

Docs read (via fetch, 8 Dec): developers.jup.ag/docs/guides/how-to-build-a-prediction-market-app-on-solana,
/docs/api-reference/prediction (OpenAPI), /docs/prediction/index.md, /docs/prediction/events-and-markets.md, /docs/legal/terms-of-use.md.
- Base URL `https://api.jup.ag/prediction/v1`; header `x-api-key`. Prediction index: "Keyless requests work at 0.5 requests per second". API is labelled BETA.
- Prices are micro-USD: 1,000,000 = $1.00 (events-and-markets page). Event `volumeUsd` is micro-USD.
- Buy orders from US, South Korea and Australia IPs are rejected (`unsupported_region`). Jupiter Terms list prohibited localities incl. the US. Kalshi buys disabled.

## Calls made (no key, from this machine; responses saved in docs/spikes/s8/)
| Call | HTTP | File |
|---|---|---|
| `GET /events?includeMarkets=true&category=economics&start=0&end=3&sortBy=volume&sortDirection=desc` | 200 | s8/events-economics.json |
| `GET /events/POLY-770450?includeMarkets=true` | 200 | s8/event.json |
| `GET /markets/POLY-3215008` | 200 | s8/market.json |
| `GET /events/search?query=gold&limit=5` | 200 | s8/search-gold.json |

Real fields seen: event `eventId, isActive, isLive, category, subcategory, tags, metadata{slug,title,imageUrl,subtitle,closeTime}, volumeUsd, volume24hr, beginAt, rulesPdf, markets[]`;
market `provider, marketId, status, result, title, openTime, closeTime (unix s), rulesPrimary, rulesSecondary, resolveAt, pricing{buyYesPriceUsd,buyNoPriceUsd,sellYesPriceUsd,sellNoPriceUsd,volume}, outcomes`.

Sample (real): POLY-770450 "Fed Decision in December?" (economics), closes 2026-12-09T23:59Z, volumeUsd 122925482000000 (= $122.9M), 5 markets; first market "25 bps increase" buy YES 980000 (= $0.98), buy NO 21000 (= $0.021).
Search returns events without nested markets (markets: 0) — fetch the event by id for prices.

Not documented: a jup.ag web URL pattern for an event/market. Canopy links to `https://jup.ag/prediction` (documented product page) only.
