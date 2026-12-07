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
| A4 | Source layout `anchor/programs/pm_amm/src/` with `pm_math.rs`, `accrual.rs`, `instructions/` (~10 ix); IDL published | [R] | — | — |
| A5 | TS helper `suggestLZero(budgetUsdc, sigmaBps)` emits `LZeroSuggestion` event | [R] | — | — |
| A6 | Binary YES/NO only; USDC collateral; 0% trading fees; admin-only resolution; no oracle integration; no mainnet deployment | [R] re-verify | — | — |
| A7 | LPs lose ~half of deposit on average at 0% fees (prior simulation) → Cover counterparty is our own labelled seed liquidity | [R] | — | — |
| A8 | Exact instruction names, accounts, signers | [V] | — | — |
| A9 | Other programs can CPI into buy/deposit/resolve | [V] | — | — |
| A10 | Who "admin" is; whether it can be a PDA | [V] | — | — |

## Pyth

| # | Fact | Status | Evidence | Verified at |
|---|---|---|---|---|
| P1 | Solana receiver program `rec5EKMGg6MxZYaMdyBfgwp4d5rB9T1VQH5pJv5LtFJ` | [R] → [V] re-confirm in docs | — | — |
| P2 | Price feed program `pythWSnswVUd12oZpeFP8e9CVaEqJg25g1Vtc2biRsT` | [R] → [V] re-confirm in docs | — | — |
| P3 | Packages `@pythnetwork/hermes-client`, `@pythnetwork/pyth-solana-receiver`; crate `pyth-solana-receiver-sdk` (`PriceUpdateV2`, `get_feed_id_from_hex`, `get_price_no_older_than`) | [R] | — | — |
| P4 | BTC/USD feed ID `0xe62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43` | [R] | — | — |
| P5 | All other feed IDs (SOL/USD, WTI/Brent, XAU/USD, EUR/USD) — from official list only | [V] | — | — |
| P6 | News: WTI & Brent indices live 17 Jun 2026; EUR/USD, GBP/USD, USD/JPY 18 Jun; gold & silver 24 Jun. Older WTI1M/USOILSPOT/UKOILSPOT from Dec 2024 | [R] | — | — |
| P7 | Which feeds have Solana price accounts / Hermes updates; devnet availability | [V] | — | — |
| P8 | Current Hermes endpoint; API key required? | [V] | — | — |
| P9 | No NGN feed found → no NGN market unless verified | [R] | — | — |

## Phoenix

| # | Fact | Status | Evidence | Verified at |
|---|---|---|---|---|
| X1 | Blocks US, Canada, UK; no KYC; waitlist dropped Jul 2026 (one source); commodity perps incl. gold & WTI (Jul snapshot); Solflare Perps runs on Phoenix | [R] | — | — |
| X2 | Live market list | [V] | — | — |
| X3 | SDK name/repo; read market data and positions without signing | [V] | — | — |
| X4 | SDK needs access code? | [V] | — | — |
| X5 | Delegated signing exists (T5 only) | [V] | — | — |
| X6 | Sanctioned-jurisdiction list from Phoenix official terms | [V] | — | — |

## Tools

| # | Fact | Status | Evidence | Verified at |
|---|---|---|---|---|
| T1 | Telegram Bot API; bot via @BotFather (human task) | [V] | — | — |
| T2 | Anchor `declare_program!` for CPI from IDL (version-dependent) | [V] | — | — |
| T3 | Vercel country header `x-vercel-ip-country` | [V] | — | — |
| T4 | Circle devnet USDC faucet vs our own test mint (S1 decides) | [V] | — | — |

## Environment (S0)

| # | Fact | Status | Evidence | Verified at |
|---|---|---|---|---|
| E1 | WSL2 Debian 13: solana-cli 3.1.10, anchor-cli 1.0.2, rustc 1.99.1, node v22.23.2, pnpm 12.5.1; platform-tools v1.52 cached | [✓] | `docs/spikes/S0.md` | Mon 15:05 |
| E2 | Devnet wallet `H9WZcEbF6VYXoRjaFpMRbCiPcssTM3kiEj5TjFxp9MrX`, balance 0 SOL, airdrop rate-limited | [✓] | `docs/spikes/S0.md` | Mon 15:16 |
