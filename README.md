# 🌳 Canopy: predict the world, protect what matters

**Prediction markets that work like protection, on Solana.** Pick the price or event that would hurt you. If it happens, your position pays out.

**[▶ Live demo (devnet)](https://canopy-six-ochre.vercel.app)** · [Try it in 60 seconds](#try-it-in-60-seconds) · [Screenshots](#screenshots) · [Proof on-chain](#proof-it-works-devnet-transactions) · [Architecture](#architecture) · [Limits](docs/LIMITATIONS.md)

![Canopy landing page](docs/screenshots/landing.jpg)

A Lagos transport operator worried about diesel, a family worried about inflation, a trader worried about a liquidation: Canopy turns each of those risks into a market you can understand and buy. Native markets run on the open-source **pm-AMM** (unmodified) and **settle on-chain from evidence**: **Pyth** prices for assets and attested **official statistics** for the economy. Around that core: **Smart Cover** ladders, **Protected Perps** (Phoenix), **Pools** that buy cover together, **Canopy Shield** post-quantum settlement receipts, and an **SDK + MCP server** for AI agents.

> Canopy Cover is a conditional payout market. It is not insurance and not financial advice.
> Payouts depend on the price at expiry and do not prevent liquidation before expiry.
> **Devnet demo. Test funds only.** Seeded prices are market prices from Canopy's own demo liquidity, not reliable probabilities.

## Try it in 60 seconds

No wallet extension needed.

1. Open **https://canopy-six-ochre.vercel.app** and press **Launch app**.
2. Press **Try demo**. Canopy creates a browser wallet on devnet and funds it with test-USDC and devnet SOL.
3. Open any market on **Explore**, enter an amount and buy **YES** or **NO**. The quote you see is a simulation of the exact pm-AMM transaction, so it is what you receive; the transaction link opens in Solana Explorer.
4. Go to **Portfolio** to sell early or claim after settlement. Try **Protect** to price cover for your own exposure, and **Shield** to verify (and tamper with) a signed settlement receipt.

Want a real wallet? Use Phantom or Solflare set to **Devnet**.

## Screenshots

| | |
|---|---|
| ![Explore](docs/screenshots/explore.jpg) **Explore**: native markets with live Pyth prices, plus read-only Polymarket markets via Jupiter. | ![Market](docs/screenshots/market.jpg) **Market**: live AMM quote, sell early, opinions, market health and on-chain activity. |
| ![Canopy Economy](docs/screenshots/economy.jpg) **Canopy Economy**: UK CPI market settled by the program from the ONS figure (3.6% → YES). | ![Protect](docs/screenshots/protect.jpg) **Protect**: tell Canopy what hurts; it finds the market and prices the cover. |
| ![Protected Perps](docs/screenshots/protected.jpg) **Protected Perps**: a Phoenix position, the cover that offsets it, and the payoff with and without. | ![Guard](docs/screenshots/guard.jpg) **Guard**: Telegram alerts near liquidation and before expiry or settlement. |
| ![Pools](docs/screenshots/pools.jpg) **Together**: Circles, market requests and non-custodial Pools. | ![Canopy Local](docs/screenshots/local.jpg) **Canopy Local**: local risks, official sources and a cost calculator for 8 countries. |
| ![Canopy Shield](docs/screenshots/shield.jpg) **Canopy Shield**: ML-DSA-65 (FIPS 204) settlement receipts, verified in the browser. | ![Connect your AI](docs/screenshots/connect.jpg) **Connect your AI**: SDK + MCP server with 16 read-only tools. |

<p align="center"><img src="docs/screenshots/mobile.jpg" alt="Canopy on mobile" width="260"><br><em>Mobile-first: bottom navigation, same live data.</em></p>

## Why it stands out

- **Two native settlement systems for the pm-AMM.** The pm-AMM settles by admin signature only. Canopy's programs make each market
  settle from evidence under a rule stored on-chain, without changing pm-AMM code:
  - **Prices → Pyth.** `canopy_cover` settles permissionlessly from a verified Pyth price, with an honest UNRESOLVED fallback.
  - **Economic data → official statistics.** `canopy_economy` (Canopy Economy) takes the published figure (e.g. UK CPI from the ONS)
    with an evidence link and hash from a configured attester; the **program** compares it with the stored threshold and settles.
    Trust assumption: the attester is Canopy's key on devnet and reports honestly; there is **no dispute window** yet.
- **Try it in one click.** A browser demo wallet is created and funded with test-USDC and devnet SOL — no extension, no network switching.
- **Protection people understand.** "I hold 100 SOL and fear 55" → the payout you'd need → its live cost from the AMM → buy.
  A **Smart Cover ladder** pays more for a bigger move; a **payoff chart** shows a perp position's result with and without cover.
- **Groups, not just traders.** Non-custodial pools vote to buy cover and get paid out automatically; Circles share it by link with Telegram alerts.
- **Every number is real.** Quotes are simulations of the exact transaction; every claim below links to a devnet transaction.

What Canopy does *not* do yet is listed plainly in [docs/LIMITATIONS.md](docs/LIMITATIONS.md).

## The problem

A transport operator in Lagos runs on diesel. When oil spikes, margins vanish — and there is nothing simple they can buy to soften that.
The same is true for a family saving in gold, a business paying suppliers in euros, or anyone holding SOL. People are exposed to prices they
cannot control, and today's hedging tools are built for traders, not for them.

## What Canopy does

Status labels: **LIVE** = built and exercised with real devnet transactions or live API data (evidence below or in `STATUS.md`);
**BUILT, PARTLY TESTED** = built and checked, with the gap stated; **ROADMAP** = not built.

| Module | What it does | Status |
|---|---|---|
| **Canopy Economy** (native economic markets) | Markets on official figures (inflation, rates, regulated fuel prices) per country: indicator, reference period, official source URL, threshold and close stored on-chain. After close the attester submits the published figure + evidence; the program applies the rule and settles the pm-AMM market; anyone can mark it UNRESOLVED after the deadline. Live markets: UK CPI Oct (settled YES from ONS 3.6%, twice — full buy → settle → claim), UK CPI Nov > 3.6%, US CPI Nov m/m > 0.3%. | **LIVE (devnet)**. On-chain NO outcome, UNRESOLVED path and non-attester rejection covered by 9 unit tests only |
| **Opinions** | Free YES/NO view on any Canopy market, without buying tokens: a 0-lamport self-transfer that references the market's opinion marker (devnet fee only). One per wallet, latest counts. Shown apart from prices: **not a market price and not volume**. | **LIVE (devnet)** — vote and change of vote tested in the browser |
| **Perps** | A destination page for Phoenix perps (SOL, BTC, WTI oil, gold, EUR/USD): mark, max leverage, taker fee, funding interval, the Canopy markets that can offset part of a loss, your Phoenix positions (read-only) and a geo-gated link to trade **on Phoenix**. Canopy never places perp orders. | **LIVE** (Phoenix mainnet data, read-only). Position discovery not tested with a wallet that holds a real Phoenix position |
| **Together** | Predict Together (share any market), Circles (interest groups: Canopy, economy and external markets in one link), Protect Together (Pools), Share cards, Market requests (`/request`, a shareable link; nothing is traded) and Circle invitations. | **LIVE (devnet)**; recipient view of request and Circle links tested on the live site |
| **Canopy SDK** (`sdk/`) | Read-only TypeScript facade over the app's own modules: market discovery, quotes, economy markets, exposure maths, Smart Cover, protection quotes, Phoenix data, portfolio, opinions and **settlement verification** (re-applies the rule, recomputes the evidence hash). | **BUILT, tested locally** (`sdk/examples/quickstart.output.txt`). **Not published to npm** |
| **Canopy Shield** (`/shield`) | Post-quantum signed settlement receipts: when a market settles, a receipt (figure, rule, source, outcome, settlement tx, network, random id) is signed with **ML-DSA-65** (NIST FIPS 204, `@noble/post-quantum` 0.7.1) using a FIPS 204 context string. Verified in the browser, in the SDK (`verifyReceipt`) and in MCP (`verify_settlement_receipt`). Receipts for 3 real settled devnet markets; the page has a one-click tamper demo. Signing key held outside the repo. | **PROTOTYPE (devnet), off-chain.** Proves integrity and signer only, not that the figure is correct; not anchored on-chain; Solana transactions remain Ed25519; library not independently audited |
| **Canopy MCP** (`mcp/`) | MCP server with 16 read-only tools for Claude or any MCP agent (search markets, quotes, economy markets, exposure, protection, perp analysis, portfolio, opinions, market health, verify settlement). No signing, no keys, no trading. | **BUILT, tested locally** over stdio with the official MCP client (`mcp/demo-output.txt`, 18 calls, 0 errors). Runs on your machine; not hosted |
| **Cover** | Buy a payout that pays 1 test-USDC per YES token if a price is past a threshold at expiry. Markets run on the open-source **pm-AMM**; each one **settles on-chain from a Pyth price** under a written rule. | **LIVE (devnet)** |
| **Markets: YES and NO** | Every market page shows the market-implied chance and YES/NO prices from live pm-AMM quotes, and lets you buy either side (YES = cover, NO = the other side of the prediction). **Sell before settlement:** partial or full exit (10–100%) via the unmodified pm-AMM `swap_yes_no` + `redeem_pair` in one transaction, with a live quote from simulating the AMM, a slippage floor (the sale fails rather than pay less than the quote), and a warning that selling YES reduces your cover. Proven both sides: YES quote 5.02 → sold 5.02 (`MSpYGmug…`), NO quote 4.95 → sold 4.95 (`44uwiJqU…`), see `docs/spikes/regression/sell_proof.json`. **Market health:** liquidity split into Canopy seed vs other LPs (from pm-AMM LP accounts), trades and test-USDC volume, and the AMM's price impact for 1 vs 100 test-USDC. On-chain activity panel with explorer links. | **LIVE (devnet)**. Realized P&L per sale is not shown (proceeds only) |
| **Portfolio** | Active positions with cost (from the wallet's own transactions), payout if the side wins and an indicative mark; settled wins with an inline Claim; full history with explorer links; pool shares. | **LIVE (devnet)** |
| **Protect** | Say what hurts you ("SOL falling", "gold rising") and how big your exposure is ("I hold 100 SOL", "I spend $2,000 a month on it") → Canopy works out the payout you'd need at the price you fear and quotes its **live cost from the pm-AMM** (a simulation of the exact buy, no pricing formula) → buy. | **LIVE (devnet)** |
| **One-click demo wallet** | "Try demo" creates a devnet wallet in the browser (key kept in this browser only) and funds it with test-USDC and a little devnet SOL, so anyone can buy cover without installing a wallet. | **LIVE (devnet)** |
| **Smart Cover ladder** | Several open markets on the same price and expiry at stepped strikes, bought as one plan (one wallet approval): a small move pays the first rung, a bigger move pays more. Each rung is quoted live by the pm-AMM; no pm-AMM change. | **LIVE (devnet)** |
| **Test-USDC faucet** | One button tops a connected wallet up to 100 test-USDC (devnet, no value) so anyone can try buying and creating markets. Sent from a dedicated faucet wallet that cannot mint or upgrade programs. | **LIVE (devnet)** |
| **Create a market** | Any wallet can open a Cover market for a verified feed (price level, above/below, 10 min–7 days) and seed it with its own test-USDC. The settlement rule is fixed on-chain (5-minute window, confidence ≤ 0.5%); the program checks the Pyth feed and exponent and the collateral at creation. | **LIVE (devnet)** |
| **Pools & Circles** | A family or co-op funds one **non-custodial vault** (a program-owned account, no admin key can move funds). Members vote with their shares to buy cover; payouts return to the vault; everyone withdraws pro-rata. After settlement the keeper claims the payout into the vault automatically (no member has to act). A **Circle** is a shareable link that opens the pool and a market watchlist, with one-tap Telegram alerts so everyone in the group gets the same expiry and settlement alerts — no accounts, no server. | **LIVE (devnet)** |
| **Share & invite** | Every market, pool and Circle has WhatsApp / Telegram / X / copy-link buttons. A shared market link unfurls with a preview image showing the question, the live YES price quoted from the pm-AMM, and expiry. A Circle link opens with an invite banner and a one-click demo wallet, so a friend can take their own position in two clicks. **Share cards**: "Make a share card of my position" renders a card (cover size, side, or result after settlement) read live from the wallet's on-chain balances, never typed in. Premium is not shown (not stored on-chain); a claimed position reads as zero. | **LIVE (devnet)** |
| **Guard** | Telegram alerts when the Pyth price gets close to your liquidation price, when a market is about to expire, and when it settles. **Monitor only — Guard never trades.** | **LIVE (devnet)** — alert service runs on the team's machine for the demo |
| **Lock** | Hedge calculator: size a perp hedge from your exposure using **live Phoenix market data** (mark price, max leverage, taker fee); link out to Phoenix behind a geo gate. | Phoenix data **LIVE (mainnet, read-only)**; order placement **ROADMAP** |
| **Protected Perps** | One screen: your perp position (read from Phoenix by wallet, or entered by you) + the recommended cover with a live quote + a **payoff chart of the result at expiry with and without cover** + a Guard alert. | **LIVE (devnet)**; a position you type in is labelled "entered by you (not read from Phoenix)". Reading a real Phoenix position not tested (no test wallet holds one) |
| **Find protection** | Map a worry (fuel, inflation, naira, euro, gold, SOL, BTC) to an open market, a market you create yourself, or an honest "not yet". | **LIVE (devnet)** |
| Oil (Brent/WTI) cover | Pyth's oil prices are not published on Solana devnet, so oil cover can't settle there yet. Oil hedging is available in Lock. | **ROADMAP** |
| **Markets home** | The home page is the market board: Trending · AI · Technology · Economy · Crypto · Energy · Metals · Currency · Culture · World. Canopy's own markets carry a **NATIVE** badge and "seeded demo liquidity"; empty categories say "coming soon". | **LIVE (devnet)** |
| **External markets (via Jupiter · Polymarket)** | Real-money prediction markets from Jupiter's Prediction API, read-only, with an **EXTERNAL** badge, their own prices and volume (never merged with ours) and a "View on Jupiter" link (hidden for US/South Korea/Australia). A filter hides markets about deaths, health, private lives or crime. If the API fails the panel says **UNAVAILABLE**. Canopy places no Jupiter orders. | **LIVE (mainnet data, read-only)** |
| **Asset pages: Gold, SOL, BTC** | One page per asset: Pyth price and trading hours, Phoenix mark/funding interval/leverage, Canopy strike ladder with live YES/NO quotes, your Phoenix position (or one you type) → recommended cover → payoff chart → Guard alert, Lock calculator, geo-gated "Open on Phoenix". | **LIVE (devnet)** + Phoenix **LIVE (mainnet data)** |
| **Canopy Local** | Nigeria, Ghana, Kenya, UK, Netherlands, US, Argentina, Turkey: local risks, links to official statistics/regulator sites, a fuel- or spending-cost calculator on *your own* numbers in your currency, the country's Canopy Economy markets (or "no market yet · request it"), and an honest list of what can protect you there today. No built-in local prices, exchange rates or oil-to-pump conversion. Perp links are hidden for the UK and US. | **LIVE** — all 8 countries checked on the live site |
| World / DFlow discovery | World's API needs a key; DFlow no longer documents its prediction-market API (`docs/spikes/S6.md`). Jupiter replaced them for read-only discovery. | **ROADMAP** |
| Opinion.trade discovery | Its public market API answers without a key (`docs/spikes/s9/`), but its markets are on BNB Chain and its terms restrict US, UK and other users. Not integrated. | **ROADMAP** |
| Mainnet, live perp orders, buying external markets | Approval-gated or out of scope. External markets trade only on their original venues where eligible. | **ROADMAP** |

Live assets: **SOL/USD, BTC/USD, Gold (XAU/USD), EUR/USD** — the Pyth feeds verified to update on Solana devnet. No naira market: there is no verified Pyth NGN feed.

## Proof it works (devnet transactions)

**Cover, end to end** (`scripts/demo-run.mjs`, log `docs/spikes/t1_demo_run.txt`) — a short-expiry SOL market, strike near spot, so the cycle completes whichever way the price moves:

| Step | Transaction |
|---|---|
| Create market (canopy_cover → pm-AMM) | [`3d1epAm7…`](https://explorer.solana.com/tx/3d1epAm7sDoSNJFkFFVkz2xdVj4BwmhTJuyTVpKRKmzVFAiMpnRETbhNw1oyn99tcoWFvSFBsPeKEkA74xjMiCZD?cluster=devnet) |
| Buy YES — quoted 19.691017, received 19.691017 | [`5YChgSLE…`](https://explorer.solana.com/tx/5YChgSLEMrwAFLvkvh1hMGHz2zV5ZU8mrnDHvKTpDU8R61iZUGkTLqCwYdkrejTaq3tesvM6SksgsgNhxzNCbkTw?cluster=devnet) |
| Resolve from Pyth (60.865 < 60.91 → YES) | [`2AxzKPjd…`](https://explorer.solana.com/tx/2AxzKPjdo7nAt8AWCUchkxfuCcZ8McM4dtQBEdYaH2hrYJZphKY12qivzmVE7KxFZ6y5DDupoi4pcJBLffNpdrNm?cluster=devnet) |
| Buyer claims +19.691017 | [`3kE3Xv1U…`](https://explorer.solana.com/tx/3kE3Xv1UbCzaJ4Y4xLt6N7eLkULJwUXTWHMmtC8E9oeLjA5GDDHihN22gJue8mXxhY8nYTyba3CKpnLnu7bJe92K?cluster=devnet) |

Browser buys from a real wallet in the app: [`5GiaHtoR…`](https://explorer.solana.com/tx/5GiaHtoRJx8ELo22BdiprcarQxHgG9BiiXBXDb81Tcbw35MMwbiREmQWsJCcyw2NHQr1Fh9w8xJt63UERJU4Lwcw?cluster=devnet), [`5WeVY2eW…`](https://explorer.solana.com/tx/5WeVY2eWnLSA34kzsPRvfYN47khWDv5qng5GPccEhUMRwN9QFpvk9wBnLbiAgyuKcW5Ae5MaciEXskkJ8bx3zxNT?cluster=devnet) (on-screen quote 19.39 = received).

**Fresh wallet, live site, no extension** (log `docs/spikes/t17_fresh_wallet_e2e.txt`): "Try demo" created and funded a browser wallet, which bought a 3-rung Smart Cover ladder in one approval ([`5shjnyo4…`](https://explorer.solana.com/tx/5shjnyo47bqabjLJ3h6yCwGTHQTmB96iZLiCJTAaZHsuWADnRvS6BYcEcXeVgtHA3Z4mUVHq35mRQXouptbMhJMU?cluster=devnet)), created and seeded its own 10-minute SOL market, bought cover (quoted 18.61, received 18.60), was settled from Pyth 12 s after expiry ([`5Z8n15U1…`](https://explorer.solana.com/tx/5Z8n15U1SxyoUbs7FoG2UZBMw1w8wSzbvEz4Z9t6wRPda3ABX5ZaZzuAsqcDHjHpkPWaehoaX84oPa4YSFVEtcpq?cluster=devnet)) and claimed 18.60 test-USDC ([`2KySU8Gr…`](https://explorer.solana.com/tx/2KySU8GrJi1oMyojx5fMjPn4DcAHZNpx9xMiEYtS2R1rB3xzhkR8jF9cKYvsoraVEzzkV9kan53bA1Adr46xkC9h?cluster=devnet)).

**User-created market** (`scripts/user-market.mjs`, log `docs/spikes/t7_user_market.txt`): a non-admin wallet (`DxRivZHe…`) creates a SOL market — [`5KgjCwhC…`](https://explorer.solana.com/tx/5KgjCwhCYTswEtdFZFSGECcCP3PjJWjnEVMihZoEXMwgwEYAcZoFDRXntcDkE41xYhNDAwKtQnj8SHBj8CVsHdaT?cluster=devnet) (it paid all rent; Canopy's PDA balance is unchanged) — and seeds 50 of its own test-USDC — [`5vyCxAXp…`](https://explorer.solana.com/tx/5vyCxAXphUd7HMWWCg1MpGGgNj7QqCk1UtuZS971BGacb4ocbxLXRNH6YxtNXmwj9EonhnM2CJ2gLY7Wk24TRN5d?cluster=devnet). At expiry the keeper settled it from Pyth like any other market (59.330 not below 59.2695 → NO) — [`5qB45xxd…`](https://explorer.solana.com/tx/5qB45xxd9U4wyhmztHw48yaiWiBzNqb6r2Dqej1bLA9iGUQfJHac4M7iy5qYzmFDi4QD9hJnXitVtJZg6iXAHfmj?cluster=devnet). The app's own create/seed transactions were simulated against devnet, including the rejected cases (wrong exponent, expiry too soon): `docs/spikes/t7_browser_builders.txt`.

**Pool, two wallets** (`scripts/pool-run.mjs`, log `docs/spikes/t2_pool_run.txt`): members deposit 60 / 40 → A proposes → B votes (threshold >60%) → the vault buys YES through the pm-AMM, signed by the program → market settles YES from Pyth → vault claims → A withdraws **85.792999 (60.0000%)**, B **57.195334 (40.0000%)**. Withdraw-during-proposal, double vote and execute-at-threshold were each rejected on-chain.

**Pool, automatic payout** (`scripts/pool-run.mjs --auto-claim`, log `docs/spikes/t9_pool_autoclaim.txt`): after the pool bought cover, no member signed anything. The keeper settled the market from Pyth (59.125 < 59.233 → YES) and claimed +92.997960 test-USDC into the vault — [`AV2wLHMn…`](https://explorer.solana.com/tx/AV2wLHMnqNeZSarUtaVrJgTpzWcEsuzuZz53RVvFkS8bqwyRVU4Mh1fXoMJqkpELWk8oT1ByVyzhq9UHLpjvXfh?cluster=devnet); members then withdrew 60.0000% / 40.0000%.

**Canopy Economy, official data, end to end** (FACTS E1–E7): demo market "UK CPI 12-month rate for October 2026 above 3.5%?"; the ONS published 3.6%.

| Step | Transaction |
|---|---|
| Browser demo wallet buys YES: 9 test-USDC → 17.433768 YES (quoted 17.44) | [`4Zizb4ni…`](https://explorer.solana.com/tx/4Zizb4ni8JT1zUDNdDrnSDBxkPPwatsv7kGUBjeDoQAUZvb1GAdYpQndKy7noUDPijRR8bDR6r4b8o7TCtLU7thF?cluster=devnet) |
| Attest before close → rejected `TradingStillOpen` (first demo market) | — |
| After close, attester submits 3.6% + ONS link; the program settles YES | [`5SmSmn4z…`](https://explorer.solana.com/tx/5SmSmn4zBBo3JUc8sUcrmE7ZVZSnEjVNqZEkhysEPViE1aXbWwPPZ8o1XVaRgeyusejUq1uqkx3V5raNQFnyPTBC?cluster=devnet) |
| Buyer claims 17.433768 test-USDC (balance 91 → 108.433768) | [`4r7LNdAr…`](https://explorer.solana.com/tx/4r7LNdArUeGSh8jGQCiaNdH18i2kpgYzdtxsh1xdQUQi4XwiMGEj69E2PyHjDUT8pftnuFUzTc9cgUNziKYzTUFH?cluster=devnet) |

`sdk.verifySettlement()` and the MCP `verify_settlement` tool re-apply the rule and recompute the evidence hash; it matches on-chain (`mcp/demo-output.txt`).

**Opinions:** a free YES opinion ([`y34MjpV6…`](https://explorer.solana.com/tx/y34MjpV6EQDXS96nxdbtrzJYiCQzvSG1qZ8j8C9kBwMqajMRaRqC99dPrLeifEvhTmxtdheoshEdRXaWW4upMzQ?cluster=devnet)), then a change to NO from the same wallet; the tally shows 1 wallet, NO (latest counts).

**Guard** (`docs/spikes/t3_guard_alerts.txt`): real Telegram alerts — price within 5% of a liquidation level (from the live Pyth price), market expiring in 10 min, expired, and settled YES (sent ~4 s after the on-chain resolution).

All transactions are on **devnet with a Canopy test-USDC mint that has no value**. The other side of every Cover trade is **seed liquidity provided by Canopy**, not other users. No user, volume or traction numbers are claimed.

## How settlement works

Every market stores its rule on-chain: feed, comparator, strike, expiry, a resolution window and a maximum confidence ratio.
`resolve` is permissionless: anyone can call it, but the **canopy_cover program** reads the Pyth `PriceUpdateV2` account in the same
transaction and only accepts a fully verified update published **at or after expiry and within the window**, with confidence inside the limit.
The program — not a keeper — decides YES or NO and resolves the pm-AMM market as its authority (a program-derived address).
If no valid price lands in the window, the market is flagged **UNRESOLVED** and escalated to a human; no price is picked silently. A price exactly equal to the strike pays NO.

**Economy markets** (`canopy_economy`) store country, indicator, reference period, official source URL, comparator, threshold, close time
and a resolve deadline. Creation is permissionless (test-USDC collateral). After close, only the configured **attester** can call
`attest_and_resolve(value, evidence_url, evidence_hash)`; the program checks that trading is closed and the deadline has not passed, compares the
value with the stored threshold (equality pays NO) and resolves the pm-AMM market by CPI. The attester submits a number, not a side, and
there is no admin override. After the deadline with no figure, anyone can mark the market UNRESOLVED. **Trust assumption:** on devnet the
attester is Canopy's team key and is trusted to report the published figure honestly; there is no dispute window.

## Architecture

```
app/        Next.js 16 (App Router) + Tailwind + Solana wallet adapter — the UI, /api/phoenix (read-only proxy), /api/geo
programs/
  canopy_cover/  Anchor 1.2.2: market wrapper; on-chain Pyth resolution rule (rule.rs, unit-tested); CPI into pm-AMM
  canopy_pool/   Anchor 1.2.2: pooled vault, share math (math.rs, unit-tested), share-weighted voting, CPI buy/claim
  canopy_economy/ Anchor 1.2.2: official-data markets; attested figure → on-chain rule (rule.rs, unit-tested) → CPI resolve
sdk/        Read-only TypeScript SDK bundled from app/src/lib (not published to npm)
mcp/        Read-only MCP server (16 tools) on the SDK, with a demo client
keeper/     resolver.mjs (triggers resolve after expiry) · guard.mjs (Telegram alerts, SQLite chat map, monitor only)
scripts/    admin (init, mint test-USDC, create market), demo-run.mjs, pool-run.mjs, spikes
docs/       FACTS.md (fact ledger with evidence), SPEC.md (decisions), spikes/ (S0–S6 + run logs), DEMO.md
```

| Program (devnet) | Address |
|---|---|
| pm-AMM (third-party, unmodified) | `8V872cTKfH1gC5zBvQhrQN2DXSmRNokPPjPsBE46MZNj` |
| canopy_cover | `9rzc1Lizcmf3a7x3hrVR41ARvCbmCN3XeWNdZQEv1U29` |
| canopy_pool | `HFA2b2KFk9ys4x6G7GYzbprLtJ9mNvLQE8DksGGTzbY4` |
| canopy_economy | `BSCtsTVk19jN3tmsuEuMbUEnZ8ymUYhgBTd6udiQHUFk` |
| Pyth receiver | `rec5EKMGg6MxZYaMdyBfgwp4d5rB9T1VQH5pJv5LtFJ` |
| Canopy test-USDC (no value) | `2sLHgXTt89g94NwZQfwMEpUJ2Q7uLESqiD1tim6wjk9X` |

## Why Solana

Cover needs an AMM, an oracle read and a payout in **one transaction**, at a cost small enough for a $10 premium to make sense.
Pyth publishes prices to Solana accounts that a program can verify inside the resolve transaction, the pm-AMM prices binary outcomes
on-chain, and program-owned vaults let a group pool money without trusting an admin.

## Run it locally

```bash
# App
cd app && npm install && npm run dev          # http://localhost:3000 (optional: NEXT_PUBLIC_RPC_URL in app/.env.local)

# Scripts / keepers (devnet)
cd scripts && npm install
ADMIN_KEYPAIR=… node scripts/admin/create-market.mjs --feed SOL --cmp BELOW --strike-bps 0 --duration 600 --seed 100
KEEPER_KEYPAIR=… node keeper/resolver.mjs      # settles expired markets from Pyth
node keeper/guard.mjs                          # Telegram alerts (TELEGRAM_BOT_TOKEN in .env)
ADMIN_KEYPAIR=… KEEPER_KEYPAIR=… node scripts/demo-run.mjs
```

Programs are built as **SBPF v3** (devnet disables v0–v2 deploys, SIMD-0500) with `cargo-build-sbf --arch v3 --tools-version v1.54`; see `scripts/vps_build.sh`.

## Tests

- `canopy_cover` resolution rule: 10 unit tests (update before expiry, window edges, low confidence, partial verification, non-positive price, equality pays NO, both comparators, UNRESOLVED only after the window) — `cargo test -p canopy_cover --lib`
- `canopy_pool` share math: 12 unit tests (first deposit, pro-rata, rounding never overpays, threshold strictly greater, no deposit/withdraw during a proposal, double vote, donation can't move share price) — `cargo test -p canopy_pool --lib`
- Guard rules: 7 tests (payload codec within Telegram's 64-char limit, distance, state transitions); payoff maths: 2 tests (incl. $2,000 gold long at 3,800 → −105.26 unprotected, −23.26 protected); fuel calculator: 3 tests — `node --test tests/*.test.mjs` (12 pass)
- `canopy_economy` rule: 9 unit tests (trading still open, past deadline, above/below, equality pays NO) — `cargo test -p canopy_economy --lib`
- SDK and MCP: real runs against devnet and the live API — `sdk/examples/quickstart.output.txt`, `mcp/demo-output.txt` (16 tools, 18 calls, 0 errors)
- On-chain negative cases exercised on devnet in `pool-run.mjs` (see log), plus the economy attest-before-close rejection.

## pm-AMM bounty

Why the pm-AMM, how deeply Canopy uses it, and the real (devnet) traction numbers: [docs/PM_AMM_BOUNTY.md](docs/PM_AMM_BOUNTY.md). Canopy uses the original Mattdgn pm-AMM devnet deployment, not PREDICT's `GV1FMGHR…` program — stated there in full.

## Built during the hackathon vs reused

**Built during the hackathon (7–8 Dec 2026):** the three Anchor programs (`canopy_cover`, `canopy_pool`, `canopy_economy`), the Pyth and official-data resolution rules, the Next.js app (markets, Perps, Local, Together, Opinions), the SDK and MCP server, Guard and resolver keepers, all scripts, tests and docs.

**Reused (with thanks):**
- **pm-AMM** by Mattdgn — https://github.com/Mattdgn/pm-amm (MIT), an implementation of the Paradigm pm-AMM paper (Moallemi & Robinson, 2024). Used **unmodified** via its devnet deployment and IDL.
- **Pyth Network** price feeds and the Pyth Solana receiver.
- **Phoenix** public market API (read-only).
- **Jupiter** Prediction Market API (read-only, BETA) for external Polymarket markets — https://developers.jup.ag/docs/prediction.
- Solana wallet adapter, Next.js, Anchor.

Infrastructure: **Helius** devnet RPC (hackathon developer plan) powers our scripts, settlement checks and the Telegram alert service.

## Limits and honest notes

Devnet only and test funds, Canopy's own seed liquidity, a trusted economic-data attester with no dispute window, external markets read-only, Phoenix execution external, cover pays on the expiry price only, no audit — the full list is in
[docs/LIMITATIONS.md](docs/LIMITATIONS.md). Not insurance. Not financial advice.
