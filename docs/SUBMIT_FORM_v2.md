## Canopy: Predict the world. Protect what matters.

A Lagos transport operator can't control diesel. A family can't control inflation. A perp trader can't control a sudden wick. **Canopy turns the risks people can't control into prediction markets they can understand and buy.** Pick the price or event that would hurt you; if it happens, your position pays out.

**Live demo (devnet):** https://canopy-six-ochre.vercel.app
**Code:** https://github.com/Stella112/canopy

### What works today
- **Explore:** native YES/NO markets on SOL, BTC, gold, EUR/USD and inflation with live Pyth prices, plus real-world markets from Polymarket via Jupiter (read-only, labelled, never merged with our volume).
- **Trade:** buy YES or NO, **sell early** in one atomic transaction, and see each market's health: liquidity, trades, volume and price impact.
- **Canopy Economy:** markets on official statistics. Proven end to end: the ONS published UK CPI at 3.6%, the program settled "above 3.5%?" YES, and the buyer claimed. Attesting before close is rejected.
- **Protect + Smart Cover:** enter your exposure; Canopy finds the market and prices it from the AMM. Smart Cover buys a ladder of strikes in one approval, so a bigger move pays more.
- **Perps:** Phoenix market data with read-only position lookup, Protected Perps (position + cover + payoff chart), **Lock** hedge sizing and **Guard** Telegram alerts near liquidation. Canopy never trades for you; perp links are geo-gated.
- **Canopy Local:** risks, sources and calculators for 8 countries, including Nigeria.
- **Together:** share markets, free on-chain opinions, Circles, and non-custodial **Pools**: a program-owned vault, share-weighted votes, a program-signed buy and pro-rata payouts.
- **Canopy Shield:** settlement receipts signed with **ML-DSA-65** (NIST FIPS 204, post-quantum), verifiable in the browser, SDK and MCP. Change one character and verification fails.
- **SDK + MCP:** a TypeScript SDK and an MCP server with 16 read-only tools so AI agents can find markets, quote cover and re-verify settlements.

### Why the pm-AMM
Outcome tokens are bounded between 0 and 1 and expire. A constant-product AMM assumes prices roam freely; an order book needs market makers we don't have on day one; LMSR needs a subsidy fixed up front; parimutuel gives no price until close. The pm-AMM's Gaussian invariant is built for outcome tokens, and its dynamic liquidity (L₀·√(T−t)) spreads LP loss evenly until expiry. That gives every new market **continuous, quotable prices from a single seed deposit**. It is the core of Canopy: every native market is a pm-AMM market created and owned by our programs, pools buy through it by CPI, selling uses its swap and redeem, and every displayed price is a simulation of the exact pm-AMM transaction.

### Architecture
- **canopy_cover:** reads the Pyth price inside the settlement transaction; accepts it only if fully verified, published inside the window after expiry, positive and within a confidence limit. Otherwise the market is UNRESOLVED; nobody picks a price.
- **canopy_economy:** stores indicator, period, source and threshold on-chain; the attester submits the figure, evidence URL and hash; **the program** decides the outcome.
- **canopy_pool:** Idle → Proposed → Holding state machine; votes must strictly exceed the threshold; withdrawals during a vote and double votes are blocked.

### Evidence (devnet, all with transaction signatures in the README)
- Quote = fill: quoted 19.691017 YES, received 19.691017; early sale quoted 5.02, received 5.02.
- Full Pyth cycle: create → buy → settle (60.865 < 60.91 → YES) → claim.
- Economy cycle: buy → attest 3.6% → settle YES → claim 17.43.
- Pool: two wallets deposited 60/40, voted, the program bought cover, settled, and withdrew 85.79 / 57.20.
- 31 Rust tests, 19 JS tests (including 7 Shield tamper tests); live end-to-end runs found 4 bugs, all fixed.

### Why Solana
Trade, oracle check and payout each fit in one cheap transaction; Pyth prices are verifiable accounts; program-owned vaults need no admin.

### Built vs reused
**Built during the hackathon:** three Anchor programs, both settlement rules, the web app, Shield, SDK, MCP server, keepers and tests.
**Reused:** the open-source **pm-AMM by Mattdgn** (MIT; Moallemi & Robinson's paper), used unmodified via its original devnet deployment `8V872cTK…`, not PREDICT's program; Pyth; Phoenix and Jupiter APIs (read-only); MCP TypeScript SDK; Anchor, Next.js; Helius devnet RPC.

### Honest limits
Devnet only, test-USDC with no value. Native trades are against Canopy's seed liquidity; no real users or traction are claimed. Economy markets use a trusted attester (our key) with no dispute window yet. Shield proves receipt integrity, not that a figure is correct, and Solana transactions remain Ed25519. Canopy Cover is a conditional payout market, not insurance and not financial advice. Payouts depend on the price at expiry and do not prevent liquidation before expiry.
