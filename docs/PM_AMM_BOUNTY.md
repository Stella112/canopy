# Canopy — entry for "Best use of the pm-AMM by PREDICT"

## Which pm-AMM Canopy uses (read this first)

Canopy is built on the **original open-source pm-AMM by Mattdgn** (`github.com/Mattdgn/pm-amm`, MIT), devnet program
`8V872cTKfH1gC5zBvQhrQN2DXSmRNokPPjPsBE46MZNj`, used **unmodified**. It implements the Paradigm pm-AMM paper
(Moallemi & Robinson, Nov 2024). PREDICT's own deployment (`GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y`, repo
`sparkfun-labs/pm-amm`, which credits Mattdgn upstream) is a different program: different instruction set, a 2% swap fee,
and also live on mainnet. We found this late in the hackathon and chose not to re-platform a working product hours before
the deadline. Same design and math; different deployment. Evidence: `docs/spikes/t11_pmamm_programs.txt`.

## Traction — real numbers, devnet only

Read from chain on Mon 7 Dec 2026 22:51 UTC by `scripts/traction.mjs` (output: `docs/spikes/t11_traction.txt`):

| Metric | Value |
|---|---|
| Canopy Cover markets (pm-AMM markets created by our program) | 9 (5 resolved from Pyth, 4 open) |
| Transactions on those pm-AMM markets | 34 |
| Buys (mint_pair + swap_yes_no) | 5, total **130 test-USDC** |
| Liquidity deposits / winning claims | 9 / 4 |
| Distinct wallets | 4 — three are Canopy test wallets, one other (may be the team's own browser wallet) |
| Fees generated | 0 — this deployment charges no fee |

**Honestly: no real users and no real volume yet.** Everything is on devnet with test-USDC (no value); the team chose not
to deploy to mainnet for this hackathon. The numbers above are what the chain shows, nothing projected.

## Why the pm-AMM (and not something else)

Canopy sells **conditional cover**: "pays 1 if SOL is below 59 at expiry". Every market has a hard expiry, prices drift like a
random walk toward 0 or 1, and many markets are small and custom (any user can create one). From the pm-AMM's own docs
(predict-pm-amm.dev) and the paper:

- **Liquidity providers lose value at a uniform rate whatever the price** ("uniform LVR"), and in the dynamic version liquidity
  shrinks as √(T−t), so expected losses to arbitrage are **constant over the market's life**. Our seed liquidity is a known,
  budgetable cost per market — roughly half of the deposit in expectation — instead of a blow-up near expiry. That is what lets
  Canopy (or a user) seed a fresh cover market for every customer's need.
- **Liquidity concentrated around 50% and withdrawn at the extremes**, which is where price-threshold cover with a strike
  near today's price trades.
- **Versus a constant-product AMM:** per the pm-AMM docs, its LPs "bleed value unevenly" and are all but guaranteed to lose
  everything at expiry. **Versus LMSR:** the docs group it with constant-product as badly matched to outcome tokens.
- **Versus an order book** (Canopy's reasoning): a user-created market for one family's fuel worry will never attract market
  makers. An AMM gives an instant, on-chain quote from the first second, and the price on screen is the AMM's real answer.
- **Versus parimutuel** (Canopy's reasoning): the payout isn't known until the pool closes. Cover needs the buyer to know
  exactly what they get: here, 1 test-USDC per YES token, fixed at purchase.
- Known limit (from the docs): the pm-AMM is optimal for random-walk-like outcomes and less so for one-off shocks.

## Depth of integration

- **Our program owns the markets.** `canopy_cover` creates every pm-AMM market by CPI with a program-derived authority, stores
  the settlement rule on-chain, and later **resolves the pm-AMM market itself from a verified Pyth price** (the pm-AMM's own
  resolution is admin-only; Canopy makes it oracle-driven and permissionless).
- **Anyone can create a market** (`create_user_market`): same CPI; the creator pays rent and seeds liquidity (`deposit_liquidity`).
- **Pools buy through the pm-AMM by CPI**: the `canopy_pool` vault (a PDA) calls `mint_pair` + `swap_yes_no` after a
  share-weighted vote, and `claim_winnings` after settlement — triggered automatically by our keeper.
- **Every price shown is the pm-AMM's answer:** quotes are simulations of the exact buy transaction; exposure sizing searches the
  pay amount whose simulated output reaches the payout the user needs. No pricing formula of our own.

## Product today and after

Works end to end on devnet: describe exposure → sized live quote → buy → Pyth settlement → claim, alone or as a pool; markets
created by users; Telegram alerts; Protected Perps with Phoenix data. After the hackathon: move to PREDICT's live program and
mainnet, oil cover once Pyth commodity data is available, and onboarding real groups (transport co-ops, families) — that is
where traction would come from.
