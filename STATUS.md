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
