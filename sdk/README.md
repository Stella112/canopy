# Canopy SDK (read-only, devnet)

A small TypeScript SDK over the **same code the Canopy app runs** (`app/src/lib/*`). It adds no new pricing or settlement logic: market decoding, live pm-AMM quotes, cover sizing, Smart Cover ladders, fuel and hedge maths are imported from the app and bundled.

- **Status:** built and tested locally (`examples/quickstart.output.txt`). **Not published to npm.** Use it from this repo.
- **Network:** Solana **devnet**, test-USDC, seeded demo liquidity. Quotes are market prices, not reliable probabilities.
- **Read-only:** nothing here signs or sends a transaction, and no private key is used.
- **External data:** Jupiter (Polymarket-sourced) and Phoenix go through the Canopy app's public API routes (`/api/jupiter`, `/api/phoenix`), so you need no third-party key. External markets are read-only and are never Canopy markets.

## Build and run

```bash
cd app && npm install            # the SDK bundles the app's modules and its @solana/* dependencies
cd ../sdk && npm install && npm run build   # → dist/index.mjs
node examples/quickstart.mjs
```

## Use

```js
import { createCanopy } from "./dist/index.mjs";
const canopy = createCanopy({ rpcUrl: "https://api.devnet.solana.com", apiBase: "https://canopy-six-ochre.vercel.app" }); // both optional

await canopy.listNativeMarkets({ status: "OPEN", feedKey: "XAU" });   // Pyth-settled price markets
await canopy.listEconomyMarkets({ country: "GB" });                    // official-data markets (Canopy Economy)
await canopy.quote(pmMarket, "YES", 10);                               // live pm-AMM quote (simulated buy tx)
await canopy.verifySettlement(pmMarket);                               // rule + evidence-hash check
```

| Method | What it returns | Source |
|---|---|---|
| `listNativeMarkets({status?, feedKey?})` | Price markets with question, strike, expiry, status, rule text | devnet `canopy_cover` accounts |
| `listEconomyMarkets({country?})` | Economy markets: country, indicator, period, threshold, official source, attested figure | devnet `canopy_economy` accounts |
| `getMarket(address)` | One market (Cover or pm-AMM address, price or economy) | devnet |
| `quote(pmMarket, side, usdc)` | Tokens out and price per $1 payout | simulation of the exact buy tx on the pm-AMM |
| `smartCover(feedKey, "BELOW"\|"ABOVE", usdcPerRung)` | Ladder rungs with live quotes | `lib/ladder` + quotes |
| `quoteProtection({feedKey, exposureUsd, fearedPrice, hurtsWhen})` | Loss at the feared price; cheapest open market that pays there, quoted for that payout | Pyth price + `lib/sizing` |
| `fuelExposure(units, pricePerUnit, pct)` / `inflationExposure(monthlySpend, pct)` | Extra monthly and yearly cost from the user's own numbers | `lib/fuel` |
| `analyzePerp({side,size,entry,price,liq?,cover?})`, `hedgePlan(...)` | Distance to liquidation; payoff at expiry with/without cover; hedge size | `lib/hedge`, `lib/payoff` |
| `phoenixMarkets(symbols?)`, `phoenixPositions(wallet)` | Phoenix perp data and a wallet's positions (mainnet, read-only) | Canopy API → Phoenix public API |
| `externalMarkets(category)` | External prediction markets (read-only) | Canopy API → Jupiter Prediction API |
| `searchMarkets(text, {includeExternal?, category?})` | Native and external matches, kept separate | all of the above |
| `countries()` | Canopy Local: risks, official sources, availability flags (no prices) | `config/countries.json` |
| `portfolio(wallet)` | Test-USDC balance and YES/NO positions with claimable flag | wallet token accounts |
| `opinions(pmMarket)` | Free community YES/NO opinions: counts per side, one per wallet (sentiment, not price or volume) | devnet transactions referencing the market's opinion markers |
| `verifySettlement(address)` | Economy: re-applies the rule to the attested figure and recomputes `sha256("<evidenceUrl>\|<figure>")`. Price: Pyth price, confidence and publish time recorded at settlement, and whether it is in the window | devnet |

## Trust assumptions shown by the SDK
- Economy markets are settled by Canopy's **attester key** submitting the published figure; the program applies the stored rule. **There is no dispute window.**
- Price markets settle on-chain from a Pyth price update under the rule shown in `rule`.
- Canopy Cover is a conditional payout market, not insurance and not financial advice.
