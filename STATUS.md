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
