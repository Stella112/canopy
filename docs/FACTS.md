# Fact Ledger

Every external fact the build relies on. Columns: fact · status · evidence (file+line, URL, or command+output) · verified at (WAT).

Status key: `[R]` researched before build (re-verify what we depend on) · `[V]` unverified, must verify before use · `[✓]` verified this build, evidence linked.

Seeded from CLAUDE.md §5 on Mon 7 Dec 2026 15:00 WAT.

---

## pm-AMM

| # | Fact | Status | Evidence | Verified at |
|---|---|---|---|---|
| A1 | Repo `github.com/Mattdgn/pm-amm`, MIT licence, Anchor/Rust, implements Moallemi & Robinson (Paradigm, Nov 2024), built for $PREDICT hackathon | [✓] repo + MIT; [R] rest | `git clone` → `vendor/pm-amm` @ `3faa955` (2026-05-25); `LICENSE` L1–3 "MIT License / Copyright (c) 2026 MattDgn" | Mon 15:10 |
| A2 | Devnet program ID: `8V872cTKfH1gC5zBvQhrQN2DXSmRNokPPjPsBE46MZNj` | [✓] | `vendor/pm-amm/anchor/Anchor.toml` `[programs.devnet]` | Mon 15:10 |
| A3 | A2 is deployed on devnet (upgradeable, authority `CYoaBP3Z35zTpYdU7RSExrjtVtpv9ntVUe9R1Mq7gUfw`, data 892864 B, 6.2155 SOL) | [✓] deployed; collateral mint still [V] | `solana program show … --url devnet` (docs/spikes/S0.md) | Mon 15:18 |
| A3b | pm-AMM toolchain: anchor 1.0.1, solana 3.0.14, pnpm, build uses `--tools-version v1.52`; crate `anchor-lang 1.0`, `anchor-spl 1.0`, `fixed 1`; program has `cpi` feature | [✓] | `anchor/Anchor.toml` `[toolchain]`; root `package.json` `build`; `anchor/programs/pm_amm/Cargo.toml` | Mon 15:10 |
| A3c | **Deployed = "Sprint 20"** (slot 458322526); interface = `idl/pm_amm.json` → `docs/spikes/s1/pm_amm_sprint20_idl.json`. On-chain IDL account + HEAD source are an OLDER version (v1 run → InstructionDidNotDeserialize). Sprint 20 Rust source not public. | [✓] | `solana program show` slot vs vendor CLAUDE.md:110/README.md:74-102; S1 v1 vs v2b runs | Mon 15:37 |
| A4 | Source layout `anchor/programs/pm_amm/src/` with `pm_math.rs`, `accrual.rs`, `instructions/` (~10 ix); IDL published | [R] | — | — |
| A5 | TS helper `suggestLZero(budgetUsdc, sigmaBps)` emits `LZeroSuggestion` event | [R] | — | — |
| A6 | Binary YES/NO; any 6-dec collateral mint; resolve_market takes only `winning_side`, signer = market authority = initializer (no oracle input) | [✓] behavioural (Sprint 20) + source (older) | S1 §9 resolve sig `2jonEoCB…`; older src resolve_market.rs:13 | Mon 15:37 |
| A6b | Repo mock USDC `8m8VRDdv…j6A` mint authority `6hAvuJ9q…5By` (third party) → we use own test mint | [✓] | `spl-token display` (S1 §4) | Mon 15:25 |
| A6c | `initialize_market(market_id u64, end_ts i64, name string, initial_price_bps u16)`; BUY = `mint_pair` + `swap_yes_no(NoToYes)`; compute ~438k (deposit) / ~461k (buy) of 1.4M limit | [✓] | S1 v2b run | Mon 15:37 |
| A7 | LPs lose ~half of deposit on average at 0% fees (prior simulation) → Cover counterparty is our own labelled seed liquidity | [R] | — | — |
| A8 | Exact instruction names, accounts, signers | [✓] for 7 of 11 ix (Sprint 20 IDL, exercised on devnet) | S1 §9–10 | Mon 15:37 |
| A9 | Other programs can CPI into buy/deposit/resolve | [V] | — | — |
| A10 | "Admin" = `market.authority` = initialize_market signer (proven). Can be a PDA via CPI: plausible, **not yet proven** (S4) | [✓]/[V] | S1 §3, §9 | Mon 15:37 |

## Pyth

| # | Fact | Status | Evidence | Verified at |
|---|---|---|---|---|
| P1 | Solana receiver program `rec5EKMGg6MxZYaMdyBfgwp4d5rB9T1VQH5pJv5LtFJ`; wormhole `HDwcJBJXjL9FpJ7UBsYBtaDjsBUhuLCUYoz3zr8SWWaQ`; executable on devnet | [✓] | `@pythnetwork/pyth-solana-receiver@0.17.0` dist/cjs/address.cjs:46-47; `solana account --url devnet` (S2 §1) | Mon 15:50 |
| P2 | Push oracle program `pythWSnswVUd12oZpeFP8e9CVaEqJg25g1Vtc2biRsT`; feed PDA = `[shard u16 LE, feedId]` | [✓] | address.cjs:48; PythSolanaReceiver.cjs getPriceFeedAccountForProgram | Mon 15:58 |
| P3b | Rust `pyth-solana-receiver-sdk` 2.0.0 requires `anchor-lang ^1.0.2` | [✓] | crates.io API | Mon 16:08 |
| P3 | Packages `@pythnetwork/hermes-client`, `@pythnetwork/pyth-solana-receiver`; crate `pyth-solana-receiver-sdk` (`PriceUpdateV2`, `get_feed_id_from_hex`, `get_price_no_older_than`) | [R] | — | — |
| P4 | BTC/USD feed ID `0xe62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43` | [R] | — | — |
| P5 | Feed IDs SOL, BTC, XAU, EUR/USD, Brent idx, WTI1M, PYTHOIL — see S2 §3 | [✓] | Hermes `/v2/price_feeds` catalogue (s2_feeds_catalogue.txt) | Mon 15:52 |
| P6 | Jupiter Prediction API: base `https://api.jup.ag/prediction/v1`, header `x-api-key`, keyless 0.5 req/s, BETA; read-only `GET /events`, `/events/search`, `/events/{id}`, `/markets/{id}`; prices micro-USD (1,000,000 = $1); providers polymarket/kalshi (buys disabled)/bisonfi. | developers.jup.ag docs fetched 8 Dec; live calls 200 in docs/spikes/S8-jupiter.md |
| P7 | Jupiter geo: buy orders from US, South Korea, Australia IPs rejected (`unsupported_region`); Jupiter Terms of Use prohibit US and other listed/sanctioned localities. Canopy does no Jupiter trading (read-only + link out). | developers.jup.ag/docs/prediction/index.md; /docs/legal/terms-of-use.md (8 Dec) |
| L1 | Canopy Local official sources (app/src/config/countries.json) each returned HTTP 200 (centralbank.go.ke 307→200) via curl, 8 Dec ~10:20 WAT: nigerianstat.gov.ng, nmdpra.gov.ng, cbn.gov.ng, statsghana.gov.gh, bog.gov.gh, knbs.or.ke, centralbank.go.ke, ons.gov.uk, gov.uk weekly-road-fuel-prices, cbs.nl, eia.gov/petroleum/gasdiesel, federalreserve.gov. Excluded (not verifiable from here): npa.gov.gh (500), epra.go.ke (timeout), bls.gov and dnb.nl (403). | curl output in STATUS 8 Dec |
| P6 | News: WTI & Brent indices live 17 Jun 2026; EUR/USD, GBP/USD, USD/JPY 18 Jun; gold & silver 24 Jun. Older WTI1M/USOILSPOT/UKOILSPOT from Dec 2024 | [R] | — | — |
| P7 | Devnet push accounts (keyless, fresh, Full): SOL, BTC, XAU, EUR/USD. **None for any oil feed** or EUR 24/7 idx | [✓] | s2_devnet_push_feeds.txt | Mon 16:03 |
| P8 | `hermes.pyth.network`: catalogue 200 keyless; `/v2/updates/price/latest` **401 unauthorized**. Docs: Pyth Pro API key (free Pyth Terminal acct, app.pyth.com), host `pyth.dourolabs.app/hermes` | [✓] | curl 14:41:39 GMT; docs.pyth.network fetch (S2 §2) | Mon 16:05 |
| P9 | No NGN feed | [✓] | `getPriceFeeds({query:'NGN',assetType:'fx'})` → 0 | Mon 15:52 |

## Phoenix

| # | Fact | Status | Evidence | Verified at |
|---|---|---|---|---|
| X1 | Blocks US, Canada, UK; no KYC; waitlist dropped Jul 2026 (one source); commodity perps incl. gold & WTI (Jul snapshot); Solflare Perps runs on Phoenix | [R] | — | — |
| X2 | 115 active perp markets incl. SOL, BTC, WTIOIL, GOLD, EURUSD (pubkeys in S3 §2); mainnet only | [✓] | `GET perp-api.phoenix.trade/v1/view/exchange/markets` → s3_markets.json | Mon 16:25 |
| X3 | SDK `@ellipsis-labs/rise` 0.13.0 (repo Ellipsis-Labs/rise-public); public HTTP `https://perp-api.phoenix.trade`; market stats + `/v1/trader/state/{authority}` readable without auth/signing | [✓] | rise README:221-222; src/api/*/client.ts; s3_phoenix_output.txt | Mon 16:25 |
| X4 | Reads: no. Trading: exchange `gated: true`, wallet `whitelisted: false` → invite/whitelist needed (T5) | [✓] | `/v1/view/exchange/status`, `/v1/invite/check/{w}` | Mon 16:25 |
| X5 | Delegated signing exists (T5 only) | [V] | — | — |
| X6 | Restricted: US, Canada, UK; Cuba, Iran, North Korea, Syria, Russia, Belarus, Crimea + non-govt-controlled Donetsk/Luhansk/Kherson/Zaporizhzhia; OFAC/EU/UK lists; no VPN | [✓] | phoenix.trade/terms-of-service §2.2–2.3, Last Updated Nov 23 2026 | Mon 16:35 |

## Tools

| # | Fact | Status | Evidence | Verified at |
|---|---|---|---|---|
| T1 | Telegram Bot API; bot via @BotFather (human task) | [V] | — | — |
| T2 | `declare_program!` exists in anchor-attribute-program 1.0.2 | [✓] | `~/.cargo/registry/src/*/anchor-attribute-program-1.0.2/src/lib.rs:74` | Mon 15:28 |
| T3 | Vercel country header `x-vercel-ip-country` | [V] | — | — |
| T4 | Collateral: own 6-decimal test mint (e.g. `43G9tGucwHmnfbtUqbEjAzbLwRYS8c7qeNPA8YKb51TZ` in S1) | [✓] | S1 §9 | Mon 15:37 |

## Environment (S0)

| # | Fact | Status | Evidence | Verified at |
|---|---|---|---|---|
| E1 | WSL2 Debian 13: solana-cli 3.1.10, anchor-cli 1.0.2, rustc 1.99.1, node v22.23.2, pnpm 12.5.1; platform-tools v1.52 cached | [✓] | `docs/spikes/S0.md` | Mon 15:05 |
| E2 | Devnet wallet `H9WZcEbF6VYXoRjaFpMRbCiPcssTM3kiEj5TjFxp9MrX`, balance 0 SOL, airdrop rate-limited | [✓] | `docs/spikes/S0.md` | Mon 15:16 |
| E3 | Devnet runs Agave 4.5.0-rc.1; SIMD-0500 "Disable deployment of SBPF v0, v1 and v2 programs" active since epoch 1224; SBPFv3 deploy active since epoch 1069 → new programs must be built `--arch v3` | [✓] | `docs/spikes/s4/vps_sbpf_diag.txt` (`solana feature status --display-all`, CLI 4.1.2) | Mon 16:20 |
| E4 | VPS `optiongenome` (host `maris`): solana-cli 4.1.2, cargo-build-sbf 4.1.0, platform-tools v1.54 (rustc 1.89.0) builds SBPF v3 `canopy_spike` (e_flags 0x3) | [✓] | `docs/spikes/s4/build_output_vps_v3.txt` | Mon 16:31 |
| E5 | Spike program `65NZziF4xSXpfnXyBXeEV7a1JxMf6KNHegouus34Wtwn` deployed on devnet (authority = VPS deployer `8VBN39V6…`) | [✓] | deploy sig `4cr7aCUp…`, `docs/spikes/s4/deploy_output_vps_v3.txt` | Mon 16:32 |
| P10 | Pyth `PriceUpdateV2` read inside an on-chain tx on devnet (SOL/USD push acct, Full) | [✓] | S4 `read_price` sig `5iiH8bcT…` | Mon 16:32 |
| A11 | pm-AMM `initialize_market` / `resolve_market` / `mint_pair` / `swap_yes_no` / `claim_winnings` are CPI-callable with a PDA signer (authority, payer, trader) | [✓] | S4 §4 sigs `3vf5QK6m…`, `3xQtB7TQ…`, `416AV9Z1…`, `5USNtuHM…` | Mon 16:39 |
| E6 | `canopy_cover` deployed on devnet `9rzc1Lizcmf3a7x3hrVR41ARvCbmCN3XeWNdZQEv1U29`; test-USDC mint `2sLHgXTt89g94NwZQfwMEpUJ2Q7uLESqiD1tim6wjk9X` (authority = VPS deployer) | [✓] | `docs/spikes/t1_deploy_cover.txt`, `docs/spikes/t1_init.txt` | Mon 17:14 |
| E7 | `canopy_pool` deployed on devnet `HFA2b2KFk9ys4x6G7GYzbprLtJ9mNvLQE8DksGGTzbY4` (upgrade authority = VPS deployer `8VBN39V6…`, SBPF v3) | [✓] | `docs/spikes/t2_deploy_pool.txt` | Mon 17:55 |
| T5 | Helius devnet RPC (`devnet.helius-rpc.com`, key in `.env` only) serves the same cluster as public devnet (genesis `EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG`, version 4.5.0-rc.1) | [✓] | getGenesisHash on both endpoints | Mon 17:22 |
| T6 | Telegram bot `@canopysolbot` (id 9263332449) token valid via getMe | [✓] | `docs/spikes/s5_telegram_output.txt` | Mon 16:49 |
| T7 | Telegram deep link `t.me/<bot>?start=<param>`: param `A-Z a-z 0-9 _ -`, max 64 chars; bot receives `/start <param>` | [✓] | core.telegram.org/bots/features (`docs/spikes/t3_facts.txt` #1) | Mon 21:50 |
| T8 | Vercel `x-vercel-ip-country` = ISO 3166-1 country of requester IP; `x-vercel-ip-country-region` = ISO 3166-2 first-level region | [✓] | vercel.com/docs/headers/request-headers (`t3_facts.txt` #2) | Mon 21:50 |
| T9 | Phoenix market page `https://www.phoenix.trade/<SYMBOL>` (308 from phoenix.trade); trader-state schema + `TokenAmount {value, decimals, ui}` from `@ellipsis-labs/rise@0.13.0` source | [✓] | curl + unpkg (`t3_facts.txt` #3–4) | Mon 21:55 |
| W1 | World documented API: Metadata `https://api.world.xyz`, Order `https://quote-api.world.xyz`; every request needs `x-api-key` (no key → 403); key via form, 2–5 days. Restricted-country list at `docs.world.xyz/countries.md` | [✓] | `docs/spikes/S6.md`, `s6_output.txt` | Mon 22:10 |
| D1 | DFlow official docs (pond.dflow.net) no longer document prediction markets; `dev-prediction-markets-api.dflow.net` NXDOMAIN; `prediction-markets-api.dflow.net` 403 | [✓] | `docs/spikes/S6.md`, `s6_output.txt` | Mon 22:10 |
| U1 | `canopy_cover` upgraded with `create_user_market` (slot 530602820, sig `5bWsZ2H8…`); discriminator sha256("global:create_user_market")[0..8] = [16,0,177,66,40,233,1,252]; `deposit_liquidity` = [245,99,59,25,151,71,233,249] (matches `idls/pm_amm.json`) | [✓] | VPS build/deploy log; `node -e` hash + IDL read | Mon 22:55 |
| U2 | Non-admin creation works; creator pays ≈0.0295 SOL (29,542,800 lamports incl. fee); PDA delta 0; wrong exponent → `ExponentMismatch` 6005; expiry <2 min → `BadExpiry` 6018 | [✓] | `docs/spikes/t7_user_market.txt`, `t7_browser_builders.txt` | Mon 22:58 |
| U3 | Config admin = `8VBN39V6ytLC3z6YBu5s5GyqRP3oxULSY7uBKyAQigYg` (Config account bytes 8..40) | [✓] | `t7_user_market.txt` | Mon 22:51 |
| U4 | Faucet wallet `4nrqCZ2X…` funded with 1 devnet SOL + 500,000 test-USDC (`5tzdbRpv…`); `/api/faucet` sent 100 test-USDC to a fresh wallet (`4SSoNFCu…`) and refused a repeat | [✓] | `docs/spikes/t8_faucet.txt` | Mon 23:15 |
| U5 | Free Pyth key (human-created, stored in `.env` + VPS 600 file): SOL feed → OK; ALL oil feeds denied — indices (BRENT, WTI1M, BRENT1M, PYTHOIL): "requires access to … [\"pyth-indices\"]"; Brent futures (BRENTG7/H7): "no grant accepts this feed (asset type 'commodity', instrument type 'future' …)". Pyth Pro-compatible programs `rec2HH…`, `HDw2E7…`, `pyt2F4…` exist on devnet | [✓] | `docs/spikes/t10_brent_post.txt`, `t10_oil_catalogue.txt`, `t10_pyth_programs.txt` | Mon 23:40 |
| B1 | Bounty "Best use of the pm-AMM by PREDICT" (pasted by human Mon ~23:55 WAT): traction (users, trades, volume, fees on the pm-AMM) is the biggest weight; pm-AMM must be core; public repo + short demo. Bounty site predict-pm-amm.dev describes program `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y` (repo sparkfun-labs/pm-amm, created 2026-09-19, README credits Mattdgn upstream; Sprint 17 swap-based + multi-outcome + 2% USDC-leg fee 50/50 DAO/creator), deployed on devnet AND mainnet. Canopy uses `8V872cTK…` (Mattdgn/pm-amm, Sprint 20 mint_pair+swap, 0% fee), devnet only — a different deployment | [✓] | `docs/spikes/t11_pmamm_programs.txt`; gh api README; web-fetch of predict-pm-amm.dev | Tue 00:00 |


## Added Tue 8 Dec 2026 (~01:00 WAT)
| # | Fact | Evidence |
|---|---|---|
| P1 | PREDICT's bounty brief lists "oracle adapters, dispute windows, a permissionless fallback" among what it wants built around the pm-AMM. | Bounty brief text pasted by the human in chat, 7 Dec 2026 |
| P2 | Deployed pm-AMM (`8V872cTK…`) `deposit_liquidity(amount, budget)` rejects a first deposit with InsufficientCollateral (6018) when the opening price is away from 50% and amount < max(x*, y*); amount 2×–6× budget succeeded at opening 40%/25%/15%. | `scripts/admin/seed-market.mjs` runs: sigs `276SyFFJ…`, `5MBjvcRV…`, `3EDYvAJv…` |
| P3 | Ladder markets (SOL below, expiry 2026-12-08T19:12Z): `Ht2RQ4DL…` strike 58.8335, `9f5Z94k6…` 57.6450, `JiLJSBmS…` 56.4564. | create_cover_market sigs `4ECvv8n8…`, `2NkjgJEB…`, `4oBUYRRT…` |
| P4 | `canopy_cover`'s admin `create_cover_market` path pays pm-AMM metadata rent from the `cover_authority` PDA (`2tnchiVF…`), which must hold SOL; funded 0.2 devnet SOL from the faucet wallet. | Failure log "Transfer: insufficient lamports 3004925, need 11892625"; transfer on VPS 8 Dec |
| P5 | Share-link formats: WhatsApp `https://wa.me/?text=<urlencoded>` (no number = contact picker); Telegram `https://t.me/share/url?url=<u>&text=<t>`, both URL-encoded; X post intent `https://x.com/intent/tweet` with `text` and `url`. | core.telegram.org/widgets/share (fetched 8 Dec, "Custom buttons" section); faq.whatsapp.com/5913398998672934 (via search summary of the FAQ, 8 Dec; direct fetch returned title only); docs.x.com/x-for-websites/post-button/guides/web-intent (via search summary, 8 Dec; developer.x.com returned 402) |

## Added Tue 8 Dec 2026 (~13:35 WAT) — official figures + economy markets
| # | Fact | Evidence |
|---|---|---|
| E1 | UK ONS: "CPI rose by 3.6% in the 12 months to October 2026" (released 18 Nov 2026; next release 16 Dec 2026). | https://www.ons.gov.uk/economy/inflationandpriceindices/bulletins/consumerpriceinflation/october2026 (read 8 Dec by subagent; URL is 100 chars, over the 96-char on-chain limit, so the market stores the ONS inflation landing page https://www.ons.gov.uk/economy/inflationandpriceindices) |
| E2 | US BLS: October 2026 CPI-U +0.4% month-on-month seasonally adjusted (released 10 Nov 2026). No 12-month figure published for October because October 2025 data are missing; September 2026 12-month change 3.7%. Next release 10 Dec 2026 08:30 ET. | https://www.bls.gov/news.release/cpi.nr0.htm (read 8 Dec by subagent) |
| E3 | NBS Nigeria home page shows "14.06%" in an unlabelled widget with no month; NOT used. | nigerianstat.gov.ng home page, 8 Dec |
| E4 | `canopy_economy` market creation needs the `economy_authority` PDA `HTxv5zGZ…` funded (pays pm-AMM rent, refunded by creator in the same ix); without it: system error 0x1. Funded 0.1 devnet SOL. | VPS run 8 Dec |
| E5 | Economy markets (seed 100 test-USDC each): DEMO "UK CPI Oct > 3.5%" pm `GKcejHjryTydSei4pp8nBKGbVzswFvGhDaMZf9bBPRt2`; "UK CPI Nov > 3.6%" pm `2YYJFqBuktGNniVPwHCXSQyGiaxjA8GC3WJhdTA6Hxde` (close 2026-12-15T23:00Z); "US CPI Nov m/m > 0.3%" pm `8fAEyqSWq4ZBoa6vjDkfz1RVMrtNa3Noh8BqJbukvorW` (close 2026-12-09T23:00Z). | create `Gk8A4ADW…`, `3uBGUc7s…`, `41qQZGEJ…`; seed `4kvV9JER…`, `4kB4dG4W…`, `63aDtUbf…` |
| E6 | Attest before close is rejected: "Error Code: TradingStillOpen" (0x1770). Attest after close with 3.6 (36, decimals 1) → "Market … resolved: winning_side=Yes", tx `TpBeXQxm8a86jqrfwNUQVumFFb6NMByhWZJpsGTCuxbw64WDTDSHa7FsTZ88qL2QPCcXh7AWm3DHMhp2nxxf3dX` (finalized, err null). Evidence hash sha256("<url>\|36") = 3448878b…5257521. | VPS `scripts/admin/economy.mjs attest`; getSignatureStatuses |
| E7 | Full official-data cycle on devnet, demo market 2 "DEMO 2 UK CPI Oct > 3.5%" (pm `5QqEWkyN92Wb7ePJzY4TEURXH7xEcFy98qqpypDa2FNz`, close 12:41:25Z): create `5S6KXo6s…`, seed 100 `21QLeo75…`; browser demo wallet 2JQ3…2qEK buys 9 test-USDC → 17.433768 YES (quoted 17.44) tx `4Zizb4ni8JT1zUDNdDrnSDBxkPPwatsv7kGUBjeDoQAUZvb1GAdYpQndKy7noUDPijRR8bDR6r4b8o7TCtLU7thF`; attest 3.6 → winning_side=Yes tx `5SmSmn4zBBo3JUc8sUcrmE7ZVZSnEjVNqZEkhysEPViE1aXbWwPPZ8o1XVaRgeyusejUq1uqkx3V5raNQFnyPTBC`; claim tx `4r7LNdArUeGSh8jGQCiaNdH18i2kpgYzdtxsh1xdQUQi4XwiMGEj69E2PyHjDUT8pftnuFUzTc9cgUNziKYzTUFH` (test-USDC 91 → 108.433768, YES 17.433768 → 0). All err null. | getTransaction pre/post token balances |

## Added Tue 8 Dec 2026 (~14:30 WAT) — SDK, MCP, Opinions, Opinion.trade, live checks
| # | Fact | Evidence |
|---|---|---|
| D1 | `@modelcontextprotocol/sdk` 1.32.2 (npm view), peer `zod ^3.25 \|\| ^4.0`; zod 4.6.7; esbuild 0.28.2. Server API `new McpServer({name,version})`, `registerTool(name, {title, description, inputSchema, annotations}, cb)`, `StdioServerTransport`; client `new Client`, `StdioClientTransport({command,args,stderr})`, `callTool(params, schema, {timeout})`. | `npm view`; `mcp/node_modules/@modelcontextprotocol/sdk/dist/esm/{server/mcp,client/stdio,client/index}.d.ts` |
| D2 | MCP demo: 16 tools listed (market_health, verify_settlement_receipt added 8 Dec), 18 tool calls, 0 isError, against devnet + live API. | `mcp/demo-output.txt` |
| D3 | Bundled ESM needs `__filename`/`__dirname` shims (a dependency referenced `__filename`; server crashed with "ReferenceError: __filename is not defined"). | `sdk/build.mjs` banner; crash log during build |
| D4 | Claude Code: `claude mcp add [options] <name> -- <command> [args...]`, `--env` before the name with another option between; `.mcp.json` `mcpServers` → command/args/env. Claude Desktop: `claude_desktop_config.json` at `%APPDATA%\Claude\` (Windows), `~/Library/Application Support/Claude/` (macOS). | https://code.claude.com/docs/en/mcp; https://modelcontextprotocol.io/docs/develop/connect-local-servers (read 8 Dec via subagent) |
| O1 | Opinion.trade public API: `GET https://openapi.opinion.trade/openapi/market` answered HTTP 200 without a key; markets carry `chainId: "56"` (BNB Chain). Terms (updated 23 Nov 2026) restrict trading for US, UK, France, Singapore, Poland, Thailand, South Korea, China and others. Not integrated. | `docs/spikes/s9/opinion_market.json`; https://docs.opinion.trade/developer-guide/opinion-open-api/overview.md, /legal/terms-of-use.md (read 8 Dec via subagent) |
| O2 | Canopy Opinions: a 0-lamport self `SystemProgram.transfer` carrying a read-only reference key `createWithSeed(pmMarket, "canopy-opinion-yes"\|"canopy-opinion-no", SystemProgram)`; accepted on devnet. YES tx `y34MjpV6EQDXS96nxdbtrzJYiCQzvSG1qZ8j8C9kBwMqajMRaRqC99dPrLeifEvhTmxtdheoshEdRXaWW4upMzQ`, then NO from the same wallet → tally 0 YES / 1 NO. | browser run on `/economy/2YYJFqBu…`; MCP `market_opinions` output |
| R1 | Live site uses the public devnet RPC (no `NEXT_PUBLIC_RPC_URL` in Vercel production); economy pages took ~8–10 s to load and the browser console showed HTTP 429 retries. | `vercel env ls production`; live-site check 8 Dec ~14:15 WAT |

| PQ1 | `@noble/post-quantum` latest is 0.7.1, MIT, repo paulmillr/noble-post-quantum; exports `ml_dsa65` from `@noble/post-quantum/ml-dsa.js` with `keygen(seed)`, `sign(msg, sk, {context})`, `verify(sig, msg, pk, {context})`; README: "has not been independently audited yet" (self-audited at 0.6.1). | `npm view @noble/post-quantum version` → 0.7.1; `node_modules/@noble/post-quantum/README.md`, `ml-dsa.d.ts` (8 Dec 2026) |
| PQ2 | ML-DSA-65 public key = 1952 bytes (observed from keygen). Shield keyId fffd4c63b8c50c899280cff1741c41df. | `sdk/dist/shield-sign.mjs --pubkey`, `app/src/config/shield.json` |
| PQ3 | Not verified by us: the user-reported Solana post-quantum announcement (3 Dec 2026). Not cited in docs. | — |
