# Submission text (paste into the hackathon form)

**Project name:** Canopy

**One-liner:** Predict the world, protect what matters: a Solana prediction-market platform with perp risk management, native economic markets settled from official data, social protection, and an SDK and MCP server for developers and AI agents.

**Links**
- Live demo (devnet): https://canopy-six-ochre.vercel.app
- GitHub: https://github.com/Stella112/canopy
- Video: _(add after recording)_

## Short description

Canopy is a prediction-market platform where people can predict real-world outcomes, offset potential losses from prices they can't control, and do it together. Native markets run on the original pm-AMM and settle on-chain from evidence: **Pyth** for prices, and **Canopy Economy** for official statistics such as inflation. Perp traders see which markets can offset part of a loss on a Phoenix position. Friends and groups share markets, form Circles, pool money in non-custodial vaults and give free opinions. Developers and AI agents read all of it through the Canopy SDK and MCP server. Everything runs on Solana devnet with test funds.

## Description

People and businesses are exposed to things they cannot control: a transport operator in Lagos to diesel, a family to gold or inflation, a business to the euro, a trader to a perp liquidation. Canopy turns those risks into markets you can understand.

- **Predict:** Canopy's own markets (NATIVE) on SOL, BTC, gold and EUR/USD next to real-money markets from Polymarket via Jupiter (EXTERNAL, read-only; they trade only on their own venue where eligible, and their volume is never merged with ours). Buy YES or NO on native markets, and **sell before settlement** (partial or full, live quote, slippage floor, a warning that selling YES reduces your cover); prices come from live pm-AMM quotes. Each market shows its **health**: liquidity (Canopy seed vs other LPs), trades and volume, and price impact. With seeded demo liquidity these are market prices, not reliable probabilities.
- **Canopy Economy (native economic markets):** markets on official figures, e.g. "Will the UK's CPI 12-month rate for October 2026 be above 3.5%?". Our `canopy_economy` program stores the indicator, reference period, official source and threshold on-chain. After trading closes, an attester submits the published figure with an evidence link and hash; the **program** compares it with the threshold and settles the pm-AMM market. Shown end to end on devnet: a browser wallet bought YES, the ONS figure 3.6% was submitted, the program settled YES and the buyer claimed. Trust assumption: the attester is Canopy's key on devnet; there is no dispute window yet.
- **Price markets settle from Pyth:** `canopy_cover` reads the Pyth price update inside the settlement transaction and only accepts one published after expiry, inside a short window and within a confidence limit. If none arrives, the market is flagged UNRESOLVED; nobody picks a price.
- **Protect:** say what hurts you and how big your exposure is; Canopy works out the payout you'd need at the price you fear and shows its real cost from the AMM (a simulation of the exact buy). A **Smart Cover ladder** buys several strikes in one approval so a bigger move pays more. Anyone can create and seed a market.
- **Perps:** a Perps page for Phoenix markets (SOL, BTC, WTI oil, gold, EUR/USD) with mark price, leverage, fees and funding interval, your Phoenix positions (read-only), the Canopy markets that could offset part of a loss, a payoff chart with and without cover, Lock (hedge sizing) and Guard (Telegram alerts near liquidation). Trading happens on Phoenix; Canopy places no perp orders. Perp links are geo-gated.
- **Canopy Local:** Nigeria, Ghana, Kenya, the UK, the Netherlands, the US, Argentina and Turkey: local risks, official sources, a cost calculator on your own numbers, the country's economy markets, or "no market yet · request it".
- **Together:** share any market, start a Circle (an interest group's watchlist of Canopy, economy and external markets in one link), pool money in a non-custodial vault that votes by share to buy cover, request a market, make a share card, and give a **free YES/NO opinion** without buying tokens (shown separately from prices and volume).
- **Canopy Shield (prototype):** settlement receipts signed with ML-DSA-65 (NIST FIPS 204 post-quantum signatures) for real settled devnet markets, verifiable in the browser, the SDK and the MCP server; change one character and verification fails. Off-chain integrity only: it does not prove the figure is correct and Solana transactions are still Ed25519.
- **Build:** a read-only **TypeScript SDK** built from the app's own modules, and an **MCP server** with 16 read-only tools (search markets, quotes, economy markets, exposure, protection, perp analysis, portfolio, opinions, market health, verify settlement, verify Shield receipt), tested with the official MCP client. Not published to npm.

**Why Solana:** the AMM trade, the oracle or evidence check, and the payout each happen in one low-cost transaction; Pyth prices live in accounts a program can verify; program-owned vaults let groups pool money without an admin.

## pm-AMM bounty (PREDICT)

The pm-AMM is the core of Canopy. Every native market, price or economic, is a pm-AMM market created and owned by our programs. Canopy adds **two settlement adapters** without changing pm-AMM code: Pyth for prices (permissionless, UNRESOLVED fallback) and attested official data for economic markets. Pools buy through it by CPI, and every price shown is the pm-AMM's own quote. **Note:** we use the original Mattdgn pm-AMM devnet deployment (`8V872cTK…`), unmodified, not PREDICT's program (`GV1FMGHR…`): same paper and math, different deployment. **Traction:** devnet only, test-USDC, mostly team and demo wallets, 0 fees, no real users yet; counts read from chain are in `docs/PM_AMM_BOUNTY.md`.

## What is live and what is not

| Live (devnet) | Live (mainnet data, read-only) | Built, tested locally | Roadmap |
|---|---|---|---|
| Native price markets (Pyth settlement), Canopy Economy (official-data settlement), buy YES/NO, claim, Smart Cover, Protect, create a market, Portfolio, Pools, Circles, share cards, market requests, Opinions, Guard alerts, Canopy Local (8 countries), one-click demo wallet | Phoenix market data and positions (Perps, Lock, Protected Perps); external markets via Jupiter (Polymarket) | Canopy SDK, Canopy MCP server (run on your machine) | Oil cover (no Pyth oil price on devnet), live perp orders, buying external markets, Opinion.trade/World/DFlow discovery, a dispute window, mainnet |

Partly tested: economy NO/UNRESOLVED/non-attester paths are unit-tested only; reading a real Phoenix position was not tested (no test wallet holds one). Evidence (devnet transaction signatures, run logs, test results) is linked from the README. All funds are a Canopy test-USDC with no value; the other side of native trades is Canopy's own seed liquidity, or the creator's for user-created markets.

## Built during the hackathon vs reused

Built during the hackathon: the `canopy_cover`, `canopy_pool` and `canopy_economy` Anchor programs, the Pyth and official-data settlement rules, the web app, the SDK and MCP server, the settlement and Guard keepers, scripts, tests and docs.
Reused: the **pm-AMM** by Mattdgn (https://github.com/Mattdgn/pm-amm, MIT; Paradigm pm-AMM paper by Moallemi & Robinson), used unmodified through its devnet deployment; **Pyth** price feeds; the **Phoenix** public API (read-only); the **Jupiter** Prediction Market API (read-only, for external Polymarket markets); the **Model Context Protocol** TypeScript SDK; Solana wallet adapter, Anchor, Next.js. Official figures come from the UK ONS. Infrastructure: **Helius** devnet RPC (hackathon developer plan) for our scripts, settlement checks and Telegram alert service.

**Disclosures:** Canopy Cover is a conditional payout market. It is not insurance and not financial advice. Payouts depend on the price at expiry and do not prevent liquidation before expiry. Economy markets rely on a trusted attester with no dispute window. External markets are read-only. Phoenix execution happens on Phoenix. Devnet demo, test funds only. Guard monitors and alerts; it cannot guarantee that liquidation is avoided.
