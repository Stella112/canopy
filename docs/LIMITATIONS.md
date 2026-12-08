# Canopy — limitations and honest notes

Everything that Canopy does **not** do, or does only partly, in one place. The README links here.

## Money and network
- **Devnet only.** The team decided not to deploy to mainnet for this hackathon. Test-USDC (`2sLHgXTt…`) has no value.
- **Liquidity is Canopy's own seed.** The other side of every Cover trade is test-USDC that Canopy deposited, not other users.
  In the pm-AMM design liquidity providers lose roughly half of the deposit on average at 0% fees, so seeding is a cost.
- **No real users or volume yet.** Traction numbers in `docs/PM_AMM_BOUNTY.md` are read from chain and are mostly team wallets.

## Product
- **Selling early is basic.** Sell (swap_yes_no + redeem_pair) shows proceeds and a 1% slippage floor; about 1% of the position can remain as a small YES + NO balance. Realized P&L per sale is not computed. The sell quote runs ~12 simulations, so it takes a few seconds. Market health counts trades in the market's last 100 transactions only, and all liquidity today is Canopy's own seed (shown as such). Portfolio's "indicative mark" is tokens × the price of a $1 buy now, labelled as not a price you can get.
- **Cost basis and history read only the wallet's last 60 transactions.** Older buys are not counted.
- **Market prices (YES ¢ / NO ¢, implied chance) come from simulating a $1 buy** on the pm-AMM, so they include that trade's slippage; YES + NO can add up to slightly over $1. There is no price-history chart: Canopy does not record past prices and none is invented.
- **Cover pays on the price at expiry.** It does not prevent a liquidation that happens before expiry, and it is all-or-nothing
  per market (a bigger move is not paid extra; the Smart Cover ladder approximates that with several markets).
- **The ladder is several separate markets.** Each rung settles independently; the wallet signs all rung transactions in one
  approval, but they are sent one by one, so one rung can fail while others succeed (the UI shows each result).
- **The payoff chart is a model of the result at expiry.** It uses the numbers you type plus the live AMM quote, caps the perp loss
  at the liquidation price, and ignores perp fees, funding and the path of the price before expiry.
- **The demo wallet** is a keypair stored in the browser's localStorage. Devnet only; anyone with access to the browser can use it.
- **The faucet** tops wallets up to 100 test-USDC and 0.05 devnet SOL from a team wallet; it is rate-limited per IP in memory and
  stops working when that wallet runs out of devnet SOL (devnet airdrops are rate-limited).
- **Oil cover is ROADMAP.** Pyth oil prices need a Pyth Pro entitlement the free key does not have. Oil hedging is in Lock only.
- **No naira price market.** No verified Pyth NGN feed exists. Country economic markets (inflation, rates) run on Canopy Economy instead; today they exist for the UK and US only, other countries show "No market yet · request it".
- **World and DFlow market discovery is ROADMAP.** World's API needs a key we don't have; DFlow's prediction-market dev host no longer
  resolves (`docs/spikes/t12_dflow_recheck.txt`).
- **Phoenix is read-only.** Market data and positions are read from Phoenix's public API; Canopy places no perp orders.
  The Phoenix link-out is geo-gated (US, Canada, UK and sanctioned regions); Ukraine is blocked entirely for now because IP location
  cannot isolate the restricted regions.
- **Guard monitors and alerts only.** It cannot guarantee that liquidation is avoided and never trades.

## Settlement
- **No dispute window.** Price markets settle from the first valid Pyth update inside a short publish window; economy markets settle as soon as the attester submits the figure. Neither has a challenge period.
- **Economy markets trust one attester.** On devnet the attester is Canopy's team key. It submits the published figure, an evidence link and a hash; the program picks the side from the stored rule, but the figure itself is trusted. Anyone can check it against the official source; nobody can dispute it on-chain yet. If no figure arrives by the deadline, anyone can mark the market UNRESOLVED.
- **Economy evidence links are limited to 96 characters on-chain**, so a market may store an official landing page rather than the exact bulletin URL; the bulletin is recorded in `docs/FACTS.md`.
- **On-chain economy edge cases** (a NO outcome, the UNRESOLVED path, a non-attester being rejected) are covered by the program's unit tests but were not run on devnet.
- **Fallback is a human.** If no valid update arrives in the window, anyone can flag the market UNRESOLVED and only then the admin
  resolves it; such markets are shown as ADMIN_RESOLVED.
- **The keepers run on the team's machines** (resolver on a VPS, Guard on a laptop). `resolve` itself is permissionless.

## pm-AMM bounty
- Canopy uses the original **Mattdgn pm-AMM** devnet program (`8V872cTK…`), unmodified — not PREDICT's `GV1FMGHR…` deployment.
  Same design and math, different program. Details: `docs/PM_AMM_BOUNTY.md`.

## External markets and local data
- **Jupiter / Polymarket markets are read-only.** Canopy calls only GET endpoints of Jupiter's BETA Prediction API (keyless at 0.5 req/s unless JUP_API_KEY is set; cached 2 min). No orders, closes or claims. Prices shown are Jupiter's buy prices; volume is Polymarket's, never added to Canopy's. The "View on Jupiter" link goes to the product page (no per-market URL pattern is documented) and is hidden for US/South Korea/Australia; Jupiter's Terms list further prohibited localities. The safety filter is a keyword list and can miss or over-hide markets.
- **Phoenix funding:** the interval is shown; the funding *rate* is not exposed by the public stats we read, so payoff charts exclude funding, fees, slippage and earlier liquidation.
- **Canopy Local** has no local prices, exchange rates or oil-to-pump conversion; the calculator is the user's own arithmetic. Official links were checked to load on 8 Dec; four sites that didn't load from our machine are left out.

## Social
- **Opinions** are free on-chain notes (a 0-lamport self-transfer that references a marker address; devnet fee only). One per wallet, latest counts; tallies read the last 200 per side. They are sentiment, never a price or volume, and a wallet can be created freely, so they are not sybil-resistant.
- **Market requests are links only.** Nothing is stored or counted; a request does not create a market.
- **Sharing is links only.** No social feed, profiles, followers or comments (out of scope by design). Share cards show on-chain balances only: no premium paid, and a claimed position reads as zero. Circle activity is not built. "Share this plan" shares the recommended market link only, never position size, entry or liquidation price.

## Developer tools
- **The SDK is not published to npm.** It is built from this repo (`sdk/`) by bundling the app's own modules. It is read-only.
- **The MCP server runs locally over stdio**; it is not hosted. All 16 tools are read-only: no signing, no keys, no trading.
- Both use the public devnet RPC by default, which is rate-limited; set `CANOPY_RPC_URL` for a private RPC.

## Untested or partly tested
- Reading a real Phoenix position (no test wallet holds one); typed-in positions are tested.
- The live site uses the public devnet RPC, so market pages can take ~10 s to load and may hit rate limits (HTTP 429) under load.
- Opinion.trade: its public API answers, but it is BNB Chain and restricts US/UK users; not integrated.

## Security
- **No audit.** Not insurance. Not financial advice.

## Canopy Shield (post-quantum receipts) — prototype
- Off-chain only: receipts are signed JSON files, not anchored on Solana and not on-chain authorization. Settlements themselves are ordinary Solana transactions signed with Ed25519; Canopy is not quantum-resistant as a whole.
- A valid receipt proves it was signed by the Shield key and not altered. It does not prove the official figure is correct (the attester is Canopy's key; no dispute window).
- One devnet signing key, held by the operator outside the repo; no rotation or revocation list yet. Receipts are generated by running a CLI after settlement, not automatically.
- `@noble/post-quantum` 0.7.1 states it has not been independently audited.
- Not built: signed protection plans / agent intents, post-quantum Pool authorization, wallet migration.
