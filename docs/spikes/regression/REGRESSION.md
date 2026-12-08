# Regression run — Tue 8 Dec 2026 (~14:15–14:30 WAT), live site + automated suites

Code under test: commit `594c0aa` (deployed to https://canopy-six-ochre.vercel.app, redeployed with `NEXT_PUBLIC_RPC_URL` = Helius devnet; the browser's resource hosts were `canopy-six-ochre.vercel.app`, `fonts.googleapis.com`, `devnet.helius-rpc.com`).

## Automated suites (`unit.txt`, `rust.txt`)
| Suite | Result |
|---|---|
| JS unit tests `node --test tests/*.test.mjs` | 12 pass, 0 fail |
| `cargo test -p canopy_cover --lib` (VPS) | 10 passed, 0 failed |
| `cargo test -p canopy_pool --lib` | 12 passed, 0 failed |
| `cargo test -p canopy_economy --lib` | 9 passed, 0 failed |
| SDK example `sdk/examples/quickstart.mjs` | exit 0, output `sdk/examples/quickstart.output.txt` |
| MCP demo `mcp/demo-client.mjs` | exit 0; 14 tools, 15 calls, 0 isError (`mcp/demo-output.txt`) |

## Live site, fresh demo wallet 9Qpt…4qqC (created and funded by "Try a demo wallet")
| Flow | Evidence |
|---|---|
| 20 routes return HTTP 200 | curl run, STATUS 14:30 entry |
| Short SOL market created (strike = spot, 10 min) | create `4hvQjMha1Lrwm9ykho3hEiLTc73jfo31i9LggXtnGbsH2VebKexUCRLPnswr9Q2yXENtARkyg3NJw56VMABpZmZd`, seed `3uZwLkWm3Lit1o5hK3yJ1UURYxwHRyCsC7oCgH7TcsGxjfnkpPmPnBqSKfHM3ECKqL9CaLMuifzqpVJSfN96ZQnB` (needed +0.3 SOL to the `cover_authority` PDA first, FACTS P4) |
| Buy YES 10 test-USDC: quoted 19.40, received 19.39 | `5GuRHtsK9PMZJ9ce2tustNtVb49JD2vW8SKbHtb4QPSShZSNWoi6SZDkNVjgdZtGoSpiDTEKC2pmDH6RkQ1MtC9t` |
| Free opinion (NO) on that market; tally 1 wallet NO | `4WQL6ewZ3vCvDkNVfEGYYyp96SNHrxu3q36greKphroh9SWNKGUj5dTFCqHVE71mjqTqfCVyQd1bNdi9yL1Tg3QP` |
| Protect: gold, falls to 3,690, 2 units → loss $160.6, recommended market + live quote | page text |
| Smart Cover ladder, gold, 30 test-USDC, 2 rungs, one approval | `uMuh4zCg9y3YdEaNy3Bzz5rwpRPbUUxE375pfoGMRmfp57FZXH4tXNy2AKd3avUdXpVGCHtgEf2YHBsimTycYJK`, `NBNTp228ruBWQjRvHy6QmhTQu1fz3BAmttudGFt9uYWbUtXtTaHihqhGbR9LKMjP98ydp7qr4mzb8K9QhsU3xaH` |
| Economy market, buy NO 10 test-USDC (US CPI Nov m/m > 0.3%): quoted 19.37, received 19.37 | `JYEgQSmKCzhqjJXnYBDpKSNBUtqTkJYucjFwyYg1ryW9Y3VGM8kYVUT1MDiQTktqyv2sSK3GPKKfM9EHj7Jr53D` |
| Portfolio shows 4 active positions (SOL YES, 2 gold rungs, US CPI NO), "pay up to 95.98" | page text |
| SOL market settled from Pyth by the keeper: price 59.880 (publish 13:28:27Z, expiry 13:28:24Z, in window) not below 59.806 → NO; SDK `verifySettlement` rule-consistent | `sol_settlement_verify.json` |
| Asset page (gold), Lock (GOLD hedge from Phoenix mark), Protected Perps: Phoenix position lookup for the wallet ran ("Phoenix account: uninitialized") | page text |
| Guard keeper restarted on Helius RPC, 3 watches | `keeper/data/guard.log` |

Earlier today (same deploy family): economy full cycle buy → attest → claim (FACTS E7), Local 8 countries, Circle and request links as a recipient, mobile 375 px no overflow, demo wallet onboarding.

Pending: gold markets settle 17:00 UTC (18:00 WAT); the ladder positions above are the claim test.

## Added 8 Dec 14:45 WAT — early selling and market health

| Check | Result |
|---|---|
| Sell YES 50% (SOL market FyVen7oQ…, localhost) | quote 5.02 → sold 5.02 test-USDC; on-chain collateral +5.015783, YES 23.579906 → 11.837288; tx `MSpYGmug…` (SwapYesNo + RedeemPair, err null) |
| Sell NO 100% (US CPI economy market 8fAEyqSW…) | buy 5 → 9.26 NO (`37EwpLtX…`); quote 4.95 → sold 4.95 (`44uwiJqU…`); 0.05 YES + 0.05 NO remain (1% floor) |
| Market health card (both pages) | SOL: 600.00 liquidity, 100% Canopy seed, 3 trades, 25.02 volume, +21.5% impact at 100. US CPI: 100.00, 1 trade then 3 after the NO round trip, impact +28.5% |
| MCP `market_health` | `mcp/demo-output.txt`: 15 tools, 16 calls, 0 errors; same numbers as the UI |
| JS unit tests / typecheck / `next build` | 12/12 pass; tsc clean; build OK |

Proof file: `sell_proof.json`.
| Live site (4c5b72b) sell NO 10% | quote 1.02 → sold 1.02, NO 19.37 → 17.45, tx `Yq5K4mzc…`; health card live on SOL market |

## Added 8 Dec ~15:10 WAT — redesign + Canopy Shield
| Check | Result |
|---|---|
| Redesign (dark theme, sidebar, landing, /connect) | desktop 1280 + mobile 375 screenshots of home, market (buy/sell/opinions), perps, protect, pools, local, connect; `next build` OK; no logic changes |
| Shield signing | 3 receipts from settled devnet markets: GKcej… YES 3.6% (`TpBeXQxm…`), 5QqEWkyN… YES 3.6% (`5SmSmn4z…`), 9Ba5j9jh… NO 59.880001 (`57qGg8qH…`); verify=true on creation |
| Shield tests `tests/shield.test.mjs` | 7 pass: receipts verify; changed figure, flipped outcome, changed tx, flipped signature byte, unknown key, wrong network all rejected. Full JS suite 19/19 |
| /shield page (local) | 3 × Verified; "Tamper: change the figure" → Verification failed (signature check ✕) |
| MCP | 16 tools, 18 calls, 0 isError; `verify_settlement_receipt` by market → ok true; tampered JSON (3.4%) → ok false |

## Final pass — Tue 8 Dec 2026 (~15:45 WAT), after consumer redesign

Raw outputs in `docs/spikes/regression/final/`.

| Check | Result | Evidence |
|---|---|---|
| JS unit tests | 19/19 pass | `final/unit.txt` |
| Typecheck + `next build` | clean; 31 routes | `final/build.txt` |
| Rust (VPS) | cover 10, pool 12, economy 9 — all pass | `final/rust.txt` |
| SDK quickstart | exit 0 | `final/sdk_quickstart.txt` |
| MCP demo client | 16 tools, 18 calls, 0 isError | `final/mcp_demo.txt` |
| Live route sweep (Vercel) | 25 pages 200; `/api/phoenix` 400 without query (expected), 200 with `?q=markets&symbols=SOL,BTC` | `final/live_routes.txt` |
| Live buy (SOL market, wallet 9Qpt…) | 10 test-USDC → 22.94 YES, quoted = received | `3ri1sQLPFdqtTxdQyz5Qpdmyot2B2cnwdGkM2kfVoWmEtVyX8AaG2sXAHxtPeJni8PqpbUQrQRgjrHcbJ2T2wUSE` |
| Live sell 50% | quote 5.02 → received 5.02 | `3f9Fr7JLVS2uEmcTifeVuXSUBFYs5YQjZF6ghxbNQEkmKHwy2PqYjZaPSAcqWpsWgSabbCoi3A4CC2aWeTaz4171` |
| Live /shield | 3 × Verified; flipping the SOL outcome → Verification failed | browser check |
| Live mobile /app (375px) | no horizontal overflow (scrollWidth 375), bottom nav, featured market, 12 cards with live prices, 0 "unavailable" | browser check |

### Bugs found by the live E2E and fixed
1. Portfolio counted sales (`RedeemPair`) as claims → "Claimed so far" was 6.03. Fixed `ac39df2`.
2. Cost basis did not shrink after a partial sale → P&L −4.96. Fixed `ac39df2` (average cost).
3. A YES sale was labelled "Sell NO" because of NO dust. Fixed `bd9802d` (label by side whose balance fell).
   Verified live after deploy: cost 5.02, P&L +0.01, claimed 0.00, history "Sell YES +5.02".
4. React #418 hydration mismatch on `/app` (date rendered on server vs browser). Fixed `a9d324e` (date set after mount).
