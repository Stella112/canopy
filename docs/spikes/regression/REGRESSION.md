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
