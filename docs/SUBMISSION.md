# Submission text (paste into the hackathon form)

**Project name:** Canopy

**One-liner:** Protection against the prices you can't control — conditional payout markets on Solana, priced by the pm-AMM and settled on-chain by Pyth.

**Links**
- Live demo (devnet): https://canopy-six-ochre.vercel.app
- GitHub: https://github.com/Stella112/canopy
- Video: _(add after recording)_

## Description

People and businesses are exposed to prices they cannot control: a transport operator in Lagos to diesel, a family to gold, a business to the euro, a holder to SOL. Hedging tools are built for traders. Canopy makes protection something you can buy in plain language.

- **Try it in one click:** "Try demo" creates a devnet wallet in your browser and funds it with test-USDC and devnet SOL — no extension, no network switching.
- **Cover:** buy a payout that pays if a price is past a threshold at expiry. Each market runs on the open-source **pm-AMM** and **settles on-chain from Pyth**: our `canopy_cover` program reads the Pyth price update inside the settlement transaction, checks it was published after expiry, inside the window and within a confidence limit, and only then resolves the market. If no valid price arrives, the market is flagged UNRESOLVED; nobody picks a price.
- **Protect / Find protection:** say what hurts you and how big your exposure is ("I hold 100 SOL", "I spend $2,000 a month on it"); Canopy works out the payout you'd need at the price you fear and shows its **real cost from the AMM** (a simulation of the exact buy). If no market fits, **anyone can create one** from the app and seed it with their own test-USDC; the settlement rule is fixed on-chain.
- **Smart Cover ladder:** several markets at stepped strikes bought as one plan in one wallet approval, so a bigger move pays more — composed from binary pm-AMM markets, with a live payout table.
- **Pools & Circles:** a family or co-op funds one non-custodial vault, votes by share to buy cover, and withdraws pro-rata after settlement. A Circle is a link that opens the pool and watchlist with no accounts.
- **Guard:** Telegram alerts when the Pyth price nears your liquidation level, when a market is about to expire and when it settles. Monitor only.
- **Markets home + external discovery:** Canopy's own markets (NATIVE) next to real Polymarket markets via Jupiter (EXTERNAL, read-only, never merged with ours).
- **Asset pages (Gold, SOL, BTC) and Canopy Local:** strike ladder, Phoenix data, payoff chart and hedge in one place; a fuel-cost calculator for six countries on the user's own numbers.
- **Lock / Protected Perps:** size a perp hedge from live Phoenix market data and see your position, matching cover and alert on one screen, with a **payoff chart** of the result at expiry with and without cover (your numbers + the live AMM quote).

**Why Solana:** the AMM trade, the oracle check and the payout each happen in one cheap transaction; Pyth prices live in accounts a program can verify; program-owned vaults let groups pool money without an admin.

## pm-AMM bounty (PREDICT)

The pm-AMM is the core of Canopy. Headline: **a Pyth oracle adapter** — the pm-AMM settles by admin signature only; our program creates and owns every market and resolves it permissionlessly from a verified Pyth price, with an UNRESOLVED fallback (no dispute window yet). Pools buy through it by CPI; every price shown is the pm-AMM's own quote. **Note:** we use the original Mattdgn pm-AMM devnet deployment (`8V872cTK…`), not PREDICT's program (`GV1FMGHR…`); same paper and math, different deployment. **Traction:** devnet only, test-USDC — 14 markets, 51 transactions, 10 buys (180 test-USDC), 6 wallets (all ours: script and demo test wallets), 0 fees. No real users yet. Full write-up, including why the pm-AMM beats order books, LMSR, constant-product and parimutuel for cover: `docs/PM_AMM_BOUNTY.md`.

## What is live and what is not

| Live (devnet) | Live (mainnet data, read-only) | Roadmap |
|---|---|---|
| One-click demo wallet; Cover markets on SOL, BTC, gold, EUR/USD; Pyth settlement; buy/claim; Smart Cover ladder; payoff chart; Protect with exposure sizing (live AMM cost); anyone can create and seed a market; Find; Pools & Circles; Guard alerts | Phoenix market data in Lock and Protected Perps (a position you type in is labelled as yours, not Phoenix's) | Oil cover (no Pyth oil feed on devnet), World/DFlow market discovery (Jupiter used instead, read-only), live perp orders, mainnet |

Evidence (devnet transaction signatures, run logs, test results) is linked from the README. All funds are a Canopy test-USDC with no value; the counterparty liquidity is Canopy's own seed, or the creator's own test-USDC for user-created markets (the market page says which). No user or volume numbers are claimed.

## Built during the hackathon vs reused

Built during the hackathon: the `canopy_cover` and `canopy_pool` Anchor programs, the Pyth resolution rule, the web app, the settlement and Guard keepers, scripts, tests and docs.
Reused: the **pm-AMM** by Mattdgn (https://github.com/Mattdgn/pm-amm, MIT; Paradigm pm-AMM paper by Moallemi & Robinson), used unmodified through its devnet deployment; **Pyth** price feeds; the **Phoenix** public API (read-only); the **Jupiter** Prediction Market API (read-only, for external Polymarket markets); Solana wallet adapter, Anchor, Next.js. Infrastructure: **Helius** devnet RPC (hackathon developer plan) for our scripts, settlement checks and Telegram alert service.

**Disclosures:** Canopy Cover is a conditional payout market. It is not insurance and not financial advice. Payouts depend on the price at expiry and do not prevent liquidation before expiry. Devnet demo, test funds only. Guard monitors and alerts; it cannot guarantee that liquidation is avoided.
