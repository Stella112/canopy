# STATUS

Live progress log. Newest at the bottom. Times in WAT (UTC+1).

---

## Mon 7 Dec 2026 15:00 WAT — Repo skeleton
- **Changed:** `git init`; saved `CLAUDE.md`; created folder skeleton (`docs/spikes`, `programs/canopy_cover`, `programs/canopy_pool`, `app`, `keeper`, `scripts`, `tests`), `.gitignore`, `.env.example`, `docs/FACTS.md` (seeded from §5), this file.
- **Evidence:** `git init -b main` → `Initialized empty Git repository in C:/canopy solana/.git/`
- **Next:** S0 environment check.
- **Blockers:** none yet.

## Mon 7 Dec 2026 15:20 WAT — S0 environment: PARTIAL PASS
- **Changed:** `docs/spikes/S0.md`, `s0_env.sh`, `s0_wallet.sh`; FACTS A1–A3b, E1–E2 updated. pm-AMM cloned to `vendor/pm-amm` (gitignored).
- **Evidence:** WSL2 has solana-cli 3.1.10, anchor-cli 1.0.2, platform-tools v1.52 (pm-AMM pins anchor 1.0.1 / solana 3.0.14 / tools v1.52). Devnet wallet `H9WZcEbF6VYXoRjaFpMRbCiPcssTM3kiEj5TjFxp9MrX` created; `solana airdrop` → "rate limit is reached", balance 0 SOL. `solana program show 8V87…MZNj --url devnet` → deployed, 892864 B.
- **Next:** S1 (build pm-AMM with anchor 1.0.2 + tools v1.52; read IDL and instructions).
- **Blockers:** devnet SOL (human faucet). Human items §10.2, §10.3, §10.4 requested.

## Mon 7 Dec 2026 15:45 WAT — S1 pm-AMM: PASS
- **Changed:** `docs/spikes/S1.md`, `docs/SPEC.md` (draft D1–D6), FACTS A3c/A6/A6b/A6c/A8/A10/T2/T4; `scripts/spikes/s1_lifecycle_v2.mjs`; logs in `docs/spikes/s1/`.
- **Evidence:** devnet lifecycle with real sigs — init `67HoJUbR…`, deposit `4gbPv7A1…`, buy `4MUUTfGa…` (quote 19.395940 / got 19.394145 YES for 10), resolve `2jonEoCB…` (`solana confirm` → "resolved: winning_side=Yes", Finalized), claim `4p1n6A8e…` (+19.394145).
- **Finding:** deployed program is pm-AMM "Sprint 20" (slot 458322526); its source is not public; on-chain IDL account and repo source are older. v1 run failed on that (InstructionDidNotDeserialize). Own deployment / Path C off the table.
- **Disclosure:** `cargo build-sbf` downloaded platform-tools v1.51 into WSL `~/.cache/solana` (not pre-approved).
- **Next:** S2 Pyth.
- **Open for human:** market opening price policy (D5). Devnet SOL left: 4.83.

## Mon 7 Dec 2026 16:10 WAT — S2 Pyth: PARTIAL PASS
- **Changed:** `docs/spikes/S2.md`, SPEC D7–D8, FACTS P1–P9, scripts `s2_feeds.mjs`, `s2_push_feeds.mjs`.
- **Evidence:** devnet push accounts read keyless — SOL/USD 60.7616 ±0.0186 (age 7s), BTC/USD 46573.73, XAU/USD 3766.3, EUR/USD 1.08633, all `verification "full"`, feedId self-check true. Hermes `/v2/updates/price/latest` → 401 unauthorized.
- **Not yet:** read inside a transaction (needs our program → combined with S4); oil has no devnet account (needs Pyth API key or drop).
- **Next:** S3 Phoenix (read-only).
- **Open for human:** Pyth API key or drop oil (D7); resolution-rule wording (D8); market opening price (D5).

## Mon 7 Dec 2026 16:40 WAT — S3 Phoenix read-only: PASS
- **Changed:** `docs/spikes/S3.md`, `s3_phoenix.sh` + outputs, SPEC D9, FACTS X2–X4, X6.
- **Evidence:** `perp-api.phoenix.trade` public routes (paths from `@ellipsis-labs/rise` 0.13.0 source): 115 active markets; SOL mark 61.02; WTIOIL mark 83.25; `/v1/trader/state/{wallet}` readable without signing; exchange `gated: true`, our wallet not whitelisted.
- **Geo:** list copied from phoenix.trade/terms-of-service §2.2 (Last Updated Nov 23 2026).
- **Next:** S4 + Path A + in-tx Pyth read (one throwaway Anchor program), then S5.
- **Open for human:** D5 opening price, D7 oil (Pyth key or drop), D8 rule wording, D9 Ukraine-region blocking.

## Mon 7 Dec 2026 17:15 WAT — S4 combined spike: BLOCKED
- **Changed:** throwaway program `docs/spikes/s4/` (compiles with anchor-lang 1.2.2), client `scripts/spikes/s4_spike.mjs` (not run), `docs/spikes/S4.md`.
- **Evidence:** devnet deploy rejected for SBPF v0/v1/v2: "Detected sbpf_version required by the executable which are not enabled". Feature list says v1/v2 active. Buffers closed, SOL recovered (4.829).
- **Disclosure:** active Solana CLI was switched 3.1.10 → 3.0.14 at 15:23 by anchor honouring pm-AMM's Anchor.toml pin during S1 builds (not approved). All S4 builds used it.
- **Blocker:** need decision (see report). Path A, pool CPI, in-tx Pyth read all depend on deploying a program.

## Mon 7 Dec 2026 16:40 WAT — S4 combined spike: PASS (built + deployed from VPS, approved "Build on VPS (B)")
- **Root cause of earlier block:** devnet (Agave 4.5.0-rc.1) has SIMD-0500 active — SBPF v0/v1/v2 deploys disabled. Rebuilt `--arch v3` on the VPS.
- **Evidence (devnet):** deploy `4cr7aCUp…` (program `65NZziF4…`); Pyth read in-tx `5iiH8bcT…`; PDA-authority create_market `3vf5QK6m…`; early resolve rejected (`OutsideResolutionWindow`); PDA vault buy `416AV9Z1…`; resolve_from_pyth `3xQtB7TQ…` (→ NO); vault claim `5USNtuHM…` (payout 0 since NO won). Full table in `docs/spikes/S4.md`.
- **Decisions:** SPEC D4 → Path A; D7 in-tx read proven; D10 pools CPI proven.
- **Side effects:** VPS 6 GB swapfile `/canopy-swapfile` (non-persistent); C: filled during a WSL platform-tools download → WSL root read-only until `wsl --shutdown`.
- **Next:** S5 (Telegram bot + wallet connect), then final SPEC summary and wait for GO T1.
- **Open for human:** Telegram bot token (S5); D5 opening price; D7 oil; D8 rule wording; D9 Ukraine regions; bounty brief text.
