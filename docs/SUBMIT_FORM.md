Predict the world, protect what matters. Prediction markets on Solana that work like protection: native pm-AMM markets settled on-chain from Pyth prices and official data, with perp risk tools, group pools, and an SDK + MCP server for AI agents.
---
People and businesses are exposed to prices they can't control: a Lagos transport operator to diesel, a family to inflation, a trader to a perp liquidation. **Canopy turns those risks into markets you can understand and buy.** Pick the price or event that would hurt you; if it happens, your position pays out.

**Live demo (devnet):** https://canopy-six-ochre.vercel.app
**Code:** https://github.com/Stella112/canopy

### How it works
- **Native markets on the pm-AMM.** Every Canopy market is a pm-AMM market created by our Anchor programs. Every price shown is the AMM's own quote, and quotes match fills (e.g. quoted 19.691017 YES, received 19.691017).
- **Settlement from evidence, not people.** `canopy_cover` reads the **Pyth** price *inside* the settlement transaction and only accepts an update published after expiry, inside a short window and within a confidence limit. If none arrives, the market is flagged UNRESOLVED; nobody picks a price.
- **Canopy Economy.** Markets on official statistics (e.g. UK CPI for October 2026 above 3.5%?). An attester submits the published figure with an evidence link and hash; the **program** compares it with the threshold and settles. Shown end to end: ONS 3.6% → YES → buyer claimed.
- **Sell early + market health.** Sell part or all of a position before settlement at a live quote; every market shows liquidity, trades, volume and price impact.

### Features
- **Explore:** a marketplace of SOL, BTC, gold, EUR/USD and inflation markets with live Pyth prices, plus external Polymarket markets via Jupiter (read-only, clearly labelled, never merged with our volume).
- **Protect:** say what hurts you and how big your exposure is; Canopy finds the market and shows the real cost. **Smart Cover** buys a ladder of strikes in one approval.
- **Perps:** live Phoenix markets (SOL, BTC, WTI, gold, EUR/USD), Protected Perps (position + cover + payoff chart), **Lock** hedge sizing and **Guard** Telegram alerts near liquidation. Canopy never trades for you; perp links are geo-gated.
- **Canopy Local:** real risks and official sources for 8 countries, including Nigeria.
- **Together:** Circles (a shared watchlist in one link), non-custodial **Pools** (a program-owned vault, share-weighted votes, program-signed CPI buy, pro-rata payouts: 60/40 members withdrew 85.79 / 57.20 on devnet), and free on-chain opinions.
- **Canopy Shield (prototype):** settlement receipts signed with ML-DSA-65 (NIST FIPS 204, post-quantum), verifiable in the browser, SDK and MCP. Change one character and verification fails.
- **For developers and AI:** a TypeScript SDK and an MCP server with 16 read-only tools (search markets, quotes, protection, perp analysis, market health, verify settlement).

### Why Solana
The AMM trade, the oracle or evidence check and the payout each happen in one low-cost transaction; Pyth prices live in accounts a program can verify; program-owned vaults let groups pool money without an admin.

### Built during the hackathon vs reused
**Built:** the `canopy_cover`, `canopy_pool` and `canopy_economy` Anchor programs, the Pyth and official-data settlement rules, the web app, SDK, MCP server, keepers, tests (31 Rust + 19 JS) and docs.
**Reused:** the open-source **pm-AMM** by Mattdgn (MIT; Moallemi & Robinson's paper), unmodified via its devnet deployment; Pyth; the Phoenix public API and Jupiter Prediction Market API (read-only); MCP TypeScript SDK; Anchor, Next.js and the wallet adapter.

### Honesty
Devnet only, test-USDC with no value; the other side of native trades is Canopy's seed liquidity; no real users or traction claimed. Economy markets rely on a trusted attester with no dispute window yet. Canopy Cover is a conditional payout market, not insurance and not financial advice; payouts depend on the price at expiry and do not prevent liquidation before expiry. Transaction evidence is linked in the README.
