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

## Mon 7 Dec 2026 17:30 WAT — T1 Core Cover: built, deployed, end-to-end PASS on devnet (browser buy pending human wallet test)
- **Go-ahead:** human said "continue building" after S4; treated as GO T1. Defaults used, pending sign-off: D5 open at 50%, D8 rule as drafted.
- **Program:** `canopy_cover` `9rzc1Lizcmf3a7x3hrVR41ARvCbmCN3XeWNdZQEv1U29` (SBPF v3, built+deployed from VPS, deploy sig `eNXch1jo…`). Rule stored on-chain per market; `resolve` permissionless and decided by the program; `mark_unresolved` after window; `admin_resolve` only for UNRESOLVED.
- **Tests:** `cargo test -p canopy_cover --lib` → 10 passed (below/above, equality→NO, stale/too-early, window edges, too-late, low confidence, partial verification, non-positive price, unresolved flag, comparator decoding).
- **Init:** config `2ULHcZhY…`; test-USDC mint `2sLHgXTt89g94NwZQfwMEpUJ2Q7uLESqiD1tim6wjk9X`; cover_authority PDA `2tnchiVF…` funded.
- **Demo run (scripts/demo-run.mjs, log docs/spikes/t1_demo_run.txt):** create `3d1epAm7…`, seed 200 `G1D5rXbm…`, buy 10 → quote 19.691017 YES = received 19.691017 (`5YChgSLE…`), resolve from Pyth 60.865 < 60.91 → YES (`2AxzKPjd…`), buyer claim +19.691017 (`3kE3Xv1U…`).
- **Markets live (24h, seeded 300 each):** SOL<58.85, BTC<46312.62, XAU<3719.96, EUR/USD<1.08171 (docs/spikes/t1_markets_24h.txt). Risk: devnet XAU/EUR push feeds were ~47 min stale at creation → may end UNRESOLVED (escalated, not silently priced).
- **App:** /explore (config-driven feeds, LIVE/ROADMAP labels, on-chain markets), /market/[address] (rule text, live Pyth, AMM-simulated quote, buy, claim), /portfolio, /protect (3-step flow), disclosures. Local RPC = Helius devnet (verified genesis = public devnet).
- **Not yet shown:** a browser-wallet buy with the on-screen premium = AMM quote (needs human's Phantom on Devnet). "Quote vs repo test vectors": not applicable as built — the quote is a simulation of the exact tx against the live pm-AMM; evidence is quote == received in every run.
- **Open for human:** Telegram /start (S5), wallet test, D5/D8 sign-off, D7 oil, D9 Ukraine regions, bounty brief.


## Mon 7 Dec 2026 17:40 WAT — T1 ACCEPTED (all items shown) + S5 wallet half PASS
- **Browser buys (human's Phantom, devnet, wallet `8bKrPvEz…`):** `5GiaHtoRJx8ELo22BdiprcarQxHgG9BiiXBXDb81Tcbw35MMwbiREmQWsJCcyw2NHQr1Fh9w8xJt63UERJU4Lwcw` (10 → 19.791381 YES) and `5WeVY2eWnLSA34kzsPRvfYN47khWDv5qng5GPccEhUMRwN9QFpvk9wBnLbiAgyuKcW5Ae5MaciEXskkJ8bx3zxNT` (10 → 19.390704 YES; on-screen AMM quote before click: 19.39 YES). Market SOL<58.852 (`AVubmhL6…`).
- **Fixes:** position refreshes after buy; receipt "Quoted X · received Y" persists (was overwritten by quote refresh).
- **S5:** Telegram message delivered to human chat (message_id 3, chat 1742494641); wallet connect + devnet signing from the browser proven by the buys above. S5 PASS pending human confirming the Telegram message was seen.
- **Next:** T2 Pools + Circles.

## Mon 7 Dec 2026 18:05 WAT — T2 Pools: deployed + two-wallet end-to-end PASS on devnet
- **Deployed:** `canopy_pool` `HFA2b2KFk9ys4x6G7GYzbprLtJ9mNvLQE8DksGGTzbY4`, deploy sig `51EcsRrERBeaVPa1zHyD3MkPTwYeZiS9gJvceiHcBRMpD3F6BWJ54qfZE6XLrqetpFaLJ4fZNHCBdxhkpKF2daJW` (`docs/spikes/t2_deploy_pool.txt`). Deployer funded from the WSL wallet: `3ABnSSrZrNVmEyx9AuwcdjbqV7x35PGsxkpFEp5d4nrmbKX21tKMSxjsXsQw2W3xTicuJyS4FjQ9Yj3oZCSFSx1h`.
- **Run (`scripts/pool-run.mjs`, log `docs/spikes/t2_pool_run.txt`):** pool `752g5M386e6273Tg8wqv2WNruKtp2UYmdbPathxs7Gf6`, threshold >60%. A (AXhBTL…) deposits 60, B (DxRivZ…) deposits 40. A proposes buy 50 on SOL<60.1806 (5-min market). Rejected as designed: B withdraw during proposal (`NotIdle`), A double vote (`CannotVote`), execute at exactly 60% (`ThresholdNotMet`). B votes → execute (PDA-signed CPI mint_pair+swap): `NbZw6wd8…`. Resolved from Pyth (59.691 < 60.181 → YES): `4Sb98yk5…`. Pool claim → vault: `5L2Zov3y…`. Withdrawals: A 85.792999 (60.0000%) `ScFgj4Xi…`, B 57.195334 (40.0000%) `nGXrKs1k…`. Pool ends IDLE, 0 shares, 0 USDC.
- **Note:** vault received 92.988333 YES vs simulated quote 93.017089 (−0.03%, inside the 3% min_out). Quote and execute were ~4 s apart; I have not proven the cause, so the UI shows quote and received separately.
- **UI:** `/pool/752g5M…` decodes the live pool (HOLDING, 2 members, 50.00 USDC, >60%); `/circle?p=…&m=…` renders pool + 4-market watchlist from the URL alone.
- **Tests:** pool math 12/12 (VPS `cargo test -p canopy_pool --lib`).
- **Open for acceptance:** "share link opens on another device" needs a public URL — will be shown once the Vercel deploy exists (T6, human creates project).
- **Next:** T3 Guard / Lock / Protected Perps.

## Mon 7 Dec 2026 22:20 WAT — T3 Guard / Lock / Protected Perps / Find: built; S6 FAIL (discovery → ROADMAP)
- **Spec:** adopted the updated CLAUDE.md pasted by the human (S6, DFlow/World discovery, new non-goal) — commit `000a1a9`.
- **S6:** FAIL. DFlow docs no longer document prediction markets (dev host NXDOMAIN, prod 403). World has a documented API but every call needs an `x-api-key` (no key → 403; keys take 2–5 days). Evidence `docs/spikes/S6.md`, `s6_output.txt`. Per §7: discovery = ROADMAP panel on Explore; World = link only.
- **Guard (LIVE devnet):** `keeper/guard.mjs` (monitor only, no keypair) + SQLite chat map + Telegram deep links. Real alerts delivered (`docs/spikes/t3_guard_alerts.txt`): msg 6 price NEAR (SOL 59.65 vs liq 57, 4.44% < 5%), msg 7 market expiring in 10 min, msg 8 expired, msg 9 **settled YES at 59.5118 (Pyth)** — VPS resolver tx `5E9C6gbD3LWGnptbZgXtm6RWYsXYnA8W6aeXMgYYzZBXXuK1ZyEtwmaVb6FaEAcFFnfXzDgVcLTm8Bbh3hn7Zq8y`. Tests: `node --test tests/guard.test.mjs` 7/7.
- **Lock (Phoenix data LIVE mainnet read-only; orders ROADMAP):** `/lock` hedge calculator from Phoenix mark price, max leverage, taker fee (e.g. $1000 × 50% on WTIOIL @ 81.1 → LONG 6.1652, margin $250 at 2×, fee $0.18). Link-out to `www.phoenix.trade/<SYMBOL>` behind geo gate.
- **Geo gate:** `/api/geo` (Vercel `x-vercel-ip-country`) + attestation. curl: US/GB/UA blocked, NG/DE allowed, no header → attestation only.
- **Protected Perps:** `/perps` reads Phoenix positions by wallet (read-only; our wallets are uninitialized there) or user entry (SIMULATED). Liq 57 long → recommends SOL < 58.852 (LIVE devnet) with BuyPanel live AMM quote; Guard link built (`p_SOL_L_57_500`).
- **Find protection:** `/find` maps risk → open Canopy market / "Canopy can create one" (ROADMAP self-serve) / honest "not yet" (inflation, NGN), plus Lock hedge link.
- **Open for acceptance:** the Perps quote needs a connected devnet wallet on screen (human to view `/perps`). Share link on another device (T2) waits for Vercel.
- **Running processes:** Guard keeper locally (background); resolver keeper on the VPS (`resolver_t3.log`, public RPC).
- **Next:** T4 polish, then T6 submission pack.

## Mon 7 Dec 2026 22:25 WAT — T3 closed by the human ("Skip, start T4")
- The human waived the on-screen wallet check of the Perps AMM quote. That panel is the same `BuyPanel` whose quote = received was shown in T1 (`5WeVY2eW…`), but it was not re-shown on `/perps` with a wallet.
- Starting T4 polish.

## Mon 7 Dec 2026 22:45 WAT — T4 polish (first pass)
- **Mobile:** nav was overflowing (wallet button off-screen at 375px). Now two rows on phones (logo + wallet, then a scrollable link row), one row on desktop; `aria-current` on the active link. Checked `/`, `/explore`, `/market/…`, `/guard`, `/lock`, `/perps`, `/protect` at 375×812 and desktop.
- **Error states:** Pyth price reads now show "loading…", "unavailable right now — retrying" or "(last known — refresh failing)" instead of a silent "…" (`usePythPriceStatus` + `PriceText` on Protect, Guard, Perps).
- **Copy:** removed internal references shown to users ("SPEC D7", "docs/spikes/S6.md", "keeper"); Brent note rewritten in plain language.
- **Accessibility:** `aria-pressed` on 10 toggle buttons (verified in DOM), labels on the unlabelled pool-address input, Circle link field and market select, global `:focus-visible` outline.
- **Brand:** `icon.svg` favicon, generated 1200×630 OG image (`/opengraph-image`, 200 image/png, checked visually), title template, `NEXT_PUBLIC_SITE_URL` → `metadataBase` (set at deploy). `.env.example` documents app/keeper vars.
- **Tests:** guard 7/7; `tsc --noEmit` clean.
- **Next:** T6 submission pack (README, DEMO.md, production build + Vercel deploy — needs the human's GitHub repo and Vercel project).

## Mon 7 Dec 2026 22:35 WAT — T6 (part): public repo + Vercel deploy (human: "CREATE THEM")
- **Secret scan before push:** no `.env`/keypair files tracked or ever committed; no 64-byte key arrays; literal search for the real Telegram token and Helius key → 0 hits in tracked files and in full `git log -p`. `app/.env.local` gitignored.
- **GitHub:** public repo https://github.com/Stella112/canopy (owner chosen by the human), `main` pushed.
- **Production build:** `npm run build` OK locally (17 routes).
- **Vercel:** project `canopy` (linked to the GitHub repo, Root Directory `app`, `.vercelignore` excludes `.env*`). Production: **https://canopy-six-ochre.vercel.app** (deployment `canopy-avrzvd03l…`, Ready). Smoke test: all pages, `/icon.svg`, `/opengraph-image`, `/api/phoenix`, `/api/geo` → 200; `/api/geo` returns the real `x-vercel-ip-country`. Explore loads all markets and Pyth prices over the public devnet RPC (no Helius key shipped to the browser).
- `NEXT_PUBLIC_SITE_URL` set for Production (applies from the next deploy). Guard keeper restarted with `APP_URL` = the live site.
- **T2 open item can now close:** Circle link on another device — https://canopy-six-ochre.vercel.app/circle?p=752g5M386e6273Tg8wqv2WNruKtp2UYmdbPathxs7Gf6&m=AVubmhL6yKWRhX2RTk4SDJjzZZ358nJmyjfqYsh98v2R
- **Next:** README, docs/DEMO.md, submission text.

## Mon 7 Dec 2026 22:55 WAT — T6: README, DEMO.md, SUBMISSION.md
- README: problem, modules with LIVE/SIMULATED/ROADMAP labels, devnet evidence table (explorer links), settlement rule, architecture + program IDs, why Solana, run/test instructions (test names checked against code), built-vs-reused credits (pm-AMM MIT, Pyth, Phoenix), limits.
- `docs/DEMO.md`: 3-minute shot list with pre-flight checklist (fresh 5-min market, keepers, Telegram) and backup plan.
- `docs/SUBMISSION.md`: paste-ready form text; video link to add after recording.
- Human items left: record the video, paste the pm-AMM bounty brief, press Submit. (Circle-on-phone check for T2 still unconfirmed.)

## Mon 7 Dec 2026 23:05 WAT — "BUILD WHAT IS LEFT": self-serve markets, exposure sizing, no SIMULATED labels
- **Program:** `canopy_cover.create_user_market` — any wallet creates a Cover market; creator refunds the PDA's rent in the same instruction; rule fixed on-chain (300 s window, 50 bps confidence, 2 min–30 days); requires the Pyth account for the feed with a matching exponent and Canopy test-USDC as collateral. Built on VPS (SBPF v3, `e_flags=0x3`, rule tests 10/10), upgraded on devnet: sig `5bWsZ2H8Xcn9k6ak4MYRj1DMsx5FEQvFdC2ELvstDEvxjMr8MQ1MgRBA8UoPQQuc4CfxoCprhsSJdUdpszkTNga7`.
- **Proof (non-admin wallet `DxRivZHe…`):** create `5KgjCwhC…`, PDA delta 0, seed 50 test-USDC `5vyCxAXp…`, settled from Pyth at expiry → NO `5qB45xxd…` (`docs/spikes/t7_user_market.txt`). App builders simulated on devnet: create OK, wrong exponent → ExponentMismatch, expiry 30 s → BadExpiry, deposit OK (`docs/spikes/t7_browser_builders.txt`).
- **App:** Find → "Create a market yourself" (feed, above/below, level, 10 min–7 days, then seed). Protect → exposure ("I hold N" / "I spend $X") → loss at the feared price → live pm-AMM cost of that payout (checked: 100 SOL, fear 55 at spot 59.429 → $442.94; quote 286.98 test-USDC for 442.62 YES). Market page says from on-chain data whether Canopy or a user seeded it. Perps typed-in position: "entered by you (not read from Phoenix)" instead of SIMULATED.
- Quote wallet (public, test-USDC only) funded with 1,000,000 test-USDC: `2Ctrz2iU…`.
- `tsc` clean; `npm run build` OK.
- **Not built:** oil cover (needs your Pyth API key), World/DFlow (keys), mainnet (no APPROVE MAINNET). No public test-USDC faucet (would need a mint key on the server — your call).

## Mon 7 Dec 2026 23:20 WAT — Test-USDC faucet (human: "Yes, add faucet")
- Dedicated faucet wallet `4nrqCZ2XmvkUrKrQV6kX8gEWFC6U22HqPMEce4WVfGKu` (key generated on the VPS, never printed): 1 devnet SOL + 500,000 test-USDC. Not the mint or upgrade authority.
- `POST /api/faucet` tops a wallet up to 100 test-USDC (transfer; faucet pays the token-account rent); 5/IP/hour best effort. "Get test-USDC" button in the buy panel (balance < 100) and in Create-market when liquidity exceeds balance.
- Evidence (`docs/spikes/t8_faucet.txt`): fresh wallet received 100 (`4SSoNFCu…`); repeat refused; bad address → 400.
- `FAUCET_KEYPAIR` set on Vercel Production as a sensitive env var; locally in gitignored `app/.env.local`.

## Mon 7 Dec 2026 23:30 WAT — Description gaps closed (human: "Yes, build them")
- **Pool auto-claim:** keeper (`keeper/resolver.mjs` → `claimPools`) claims settled pool positions. Proof `docs/spikes/t9_pool_autoclaim.txt`: pool `5zduXaEW…` held 92.997960 YES; no member signed; keeper resolved (YES) and claimed `AV2wLHMn…`; A/B withdrew 85.798776 / 57.199184 = 60.0000% / 40.0000%. VPS keeper restarted with the new code.
- **Circles alerts:** "Get alerts for this market" (and "when the pool's cover settles") Telegram links on the Circle page; checked in browser (link `t.me/canopysolbot?start=m_61hRLo4A…`, pool-derived address matches the market). Pressing Start in Telegram is a human step — not re-tested here (same payload as T3 market alerts).
- **Explore Inflation** category with honest empty state (checked in browser).
- Found: pm-AMM minimum market duration is >300 s (first proof attempt with 240 s → InvalidDuration; rerun with 330 s).

## Mon 7 Dec 2026 23:40 WAT — Decision
- Human: "i am not deploying on mainnet". Canopy stays devnet-only for the hackathon; mainnet is not a pending item.

## Mon 7 Dec 2026 23:45 WAT — Oil Cover attempt with the human's Pyth key
- Key works (SOL update returned), but the free tier is **not entitled to any oil feed**: Brent/WTI/PYTHOIL indices need the "pyth-indices" group; Brent futures are refused for asset type "commodity". Evidence `docs/spikes/t10_brent_post.txt`.
- Also checked: no oil push account on devnet in either Pyth program set (`t10_push_accounts.txt`); oil funds USO/BNO (Pyth equity feeds) also denied for the free key (`t10_oil_proxy.txt`).
- Built and ready: `keeper/pyth-post/post-feed.cjs` (posts a fully verified update into a devnet push account via Pyth's own programs; Node 22 shim documented in its README). Oil stays ROADMAP until the account has commodity/index access.

## Tue 8 Dec 2026 00:05 WAT — pm-AMM bounty (human: "A, keep it")
- Bounty brief pasted by the human. Found: PREDICT's pm-AMM is program `GV1FMGHR…` (sparkfun-labs/pm-amm, devnet + mainnet, 2% fee); Canopy uses Mattdgn's `8V872cTK…`. Human chose option A: keep Canopy as is and enter honestly.
- Real devnet traction measured from chain (`scripts/traction.mjs`, `docs/spikes/t11_traction.txt`): 9 markets, 34 tx, 5 buys / 130 test-USDC, 4 wallets (3 team), 0 fees.
- `docs/PM_AMM_BOUNTY.md` written (deployment note, traction, why pm-AMM vs alternatives, depth of integration); linked from README and SUBMISSION.

## Tue 8 Dec 2026 00:50 WAT — the five approved items (human: "Approve all five")
1. **One-click demo wallet** — `app/src/lib/demoWallet.ts` (devnet keypair in localStorage) + "Try demo"; `/api/faucet` with `sol:true` adds devnet SOL (to 0.05). Evidence `docs/spikes/t13_demo_wallet.txt`.
2. **Smart Cover ladder** — `lib/ladder.ts` + `LadderPanel` on Protect; 3 seeded SOL rungs (−1/−3/−5%, expiry 19:12 UTC). Unit tests `docs/spikes/t14_ladder_tests.txt`. New `scripts/admin/seed-market.mjs` (deployed pm-AMM needs amount > budget at skewed opening prices — FACTS P2).
3. **Payoff chart** — `lib/payoff.ts` + `PayoffChart` on Protected Perps (palette validated, legend + dashed secondary encoding, hover, table view). Tests `t15_payoff_tests.txt`.
4. **Docs** — bounty doc leads with the Pyth oracle adapter (no dispute window, stated); `docs/LIMITATIONS.md`; README opens with strengths; SUBMISSION + DEMO updated.
5. **Fresh-wallet E2E on the live site** — demo wallet → ladder → payoff chart → create + seed market → buy → Pyth settlement (12 s after expiry) → claim. `t17_fresh_wallet_e2e.txt`. Traction recount `t16_traction.txt`: 14 markets, 51 tx, 10 buys / 180 test-USDC, 6 wallets (all team), 0 fees.
- Ops: cover_authority PDA funded 0.2 SOL from faucet (FACTS P4). Faucet ~1 SOL left (≈20 demo wallets).
- **Blocker for the human:** C: drive was 100% full (truncated a file; restored from git). Deleted only `app/.next` (rebuildable). Needs space freed outside the repo before recording.

## Tue 8 Dec 2026 — social sharing (approved: items 1–3 + 4)
1. **Share buttons** — `components/ShareBar.tsx` (WhatsApp, Telegram, X, copy) on market, pool and Circle pages. Formats in FACTS P5.
2. **Link previews** — `app/market/[address]/opengraph-image.tsx` + `layout.tsx` metadata: question, live YES price from a 10 test-USDC pm-AMM simulation, expiry/settlement. Verified rendering locally (SOL below 57.645: YES $0.27 per $1).
3. **Circle invite** — invite banner + demo-wallet button when a Circle link is opened; "Pass this Circle on" share bar.
4. **Share cards** — `/card/<market>/<wallet>` page + preview image, built only from on-chain balances and market state (`lib/card.ts`). Verified locally: wallet 8dGB…enE4 on Fw72HY4g… shows "Pays 38.91 test-USDC if YES".
- Not built (forbidden by CLAUDE.md §3.4): social feed, public profiles/performance, followers. Not built: copy-a-plan links, Circle activity.
- Limit: premium is not on the card (not stored on-chain); after claiming, the position reads as zero.

## Tue 8 Dec 2026 — UI: nav, home, copy fix
- **Nav**: 9 links → 5 (Protect ▾, Markets, Groups ▾, Trade ▾, Portfolio); click-open dropdowns with one-line descriptions; mobile menu button (all pages reachable on a 375 px screen). Verified locally desktop + mobile.
- **Home**: hero with live Pyth prices (SOL, BTC, gold, EUR read from devnet), one primary CTA + demo wallet; live "Open markets" (deduplicated, soonest first); "How cover works" in 3 steps; "Three ways to use Canopy" replaces the module grid; honesty summary kept in text.
- **Copy fix**: market share text said "Take a side" but only YES can be bought; now "Cover pays $1 per token if YES".

## Tue 8 Dec 2026 ~10:15 WAT — consumer upgrade (YES/NO, home, nav, portfolio, Together, Explore)
- **YES and NO trading**: `buildBuyTx`/`quoteBuy` take a side (mint_pair + swap_yes_no; direction 0 = YesToNo, 1 = NoToYes per idls/pm_amm.json). Market page: implied chance, YES ¢ / NO ¢ from $1 buy simulations, two-sided trade panel. Protect/Perps still sell cover (YES).
  - Local NO buy: 5 test-USDC → quoted 6.78 / received 6.78 NO on Fw72HY4g… (`45fNncuREW5qLrtkaPqDq3fLLzDXEJaqG1H87bXmGXa1hrQXf21dDJaK4p4pNgxKptWieQ3zc41Cs5mzY9aKTMT8`).
  - Live site, wallet 8dGB…enE4: created 10-min SOL-below-59.434 market GAEzt96u… (`MjppH2LjF7VhWqPxq7F79PoYkmA5NxJPxPqcTFifXqawof4TsJbvHX1c9C6JkXUTQJtchjpf73m68gDqba23mds`), seeded 30 (`32SxzYAHXVtrFrvtLWs2vvxF42PGxQjh9xVbRMPfx6EC419jfptHjTz4BBrBMvmrsz2z36N46yhz21yLPHyUaAby`), bought NO 10 → quoted 18.21 / received 18.19 (`56yC4WQkjN73fmEhE5snqRibFmAgDvkVGfMuwzV7CkJ8opM9FRwwqWNSqucGCP9r2KdHQTfaSqJQ7nkjPDZBJzfX`). Settlement + claim: see next entry.
- **Market page**: on-chain activity (vault collateral, recent tx with explorer links); resolution rule collapsible; trade panel above activity on mobile.
- **Nav**: Protect ▾ · Markets · Trade ▾ · Together ▾ · Portfolio; mobile bottom tab bar + ☰ menu. Demo-wallet "D" icon replaced.
- **Home**: "The world is unpredictable. Be prepared." hero with live Pyth prices; open markets with live YES/NO; Protect together with real pools.
- **Portfolio**: tiles (active, claimable, claimed, in pools); Active (cost from own tx, payout if wins, indicative mark labelled), Settled (inline claim), History (explorer links), Pools.
- **Together**: pools listed from the pool program before the create form. **Explore**: Open/Settled tabs, dedupe by on-chain params (strike untouched), skeletons, live prices on open cards.
- Fix: faucet 409 now refreshes balances; create-market panel listens for funding.
- Not built: price-history chart (no recorded history; none invented), selling before settlement.
- **NO-side E2E on the live site (wallet 8dGB…enE4)**: market GAEzt96u… settled on-chain from Pyth, NO won (59.450 vs strike 59.434, published 08:15:20 UTC, ~18 s after expiry). Share card showed "NO won: 18.19 test-USDC payout". Claimed 18.19 from Portfolio → Settled (`46M4AunrcnJqVKsKUP853tWpS9Nmj1T752gfmj46LkJW65HDwRUEVhAEgtALTPfoFiyHdvPgHyHAn1Hx9YErCqCh`).
- Fix found by that run: Portfolio history stalled on the public devnet RPC (batched getParsedTransactions); now single requests, 3 in parallel, shown as they arrive, last 60 tx. Dust under 0.01 token hidden.
- Portfolio history: per-wallet cache of classified transactions + 2 parallel reads with backoff. Verified live (8dGB…enE4): costs 10.00 on all three ladder rungs (matches the 30 test-USDC ladder split), "Claimed so far" 36.79 = 18.19 (NO, today) + 18.60 (YES, earlier run).
- **Demo pool funded** (team wallets, labelled "(team)" in its name): pool `CLba3LkawuZxp85EuRPNXct4narwxPzGbVjoHswTTR22` "Lagos Co-op demo (team)", >50% approval. Created by 8dGB…enE4 (`5rhQJepjiWNFiMuzEDbKWoPugau3fo8mTbkEwYkcBHf7Bny47npyXTJeWdoGAeCEuXvExS5QtgKtAenRxkoF2Uhj`), deposit 40 (`U46yAqthNDC2ui4PXKW3fQABBuuGaufrxNuMMUTLKKVknTa7VFN6AyoJya7hDKuB5c3pSzm5B5czpFZmj44Hwdq`); 5NzJ…Ri3D joined + deposit 30 (`5m6CcWcT7Vjcrdg6sZLtJCZvjy6T42sxQXvTCiSUEAAWUg7EeB1oSCFVWGPfcmjcD8goNxxUZ8c1UnS21rdbFZij`). Live home shows 2 members · 70.00 test-USDC. State IDLE (no proposal yet).
- **Demo pool buys cover**: proposal #1 by 8dGB…enE4, 20 test-USDC on "SOL below 57.645" (Fw72HY4g…), quote 71.94 YES (`4nh4cyEHa2L5EPBhmBwpQHB9E5NoUJTN9UVenLDgBkTP2Njzx33cxqarwF98mexyhHAGFxxZFbPvjT2YrwGQoRV`); 57.14% of shares approved (>50%). Executed (`5vLhXWrkwuVtx6vnANrh2q1M92chScZEKCFDGMBotimYfYaAvXvcFprPvqq1XWiTGfMWoyFv9vu8qwbZQ4P1eYT4`): pool vault authority 7Hq2cx1L… 70 → 50 test-USDC, received 71.911785 YES. Pool state HOLDING; market expires 2026-12-08 19:12:11 UTC (20:12 WAT); keeper claims any payout into the vault.

## Tue 8 Dec ~10:00 WAT — Final expansion §1–§2: Jupiter discovery + markets-first home
- S8 spike: docs/spikes/S8-jupiter.md (4 keyless GETs, HTTP 200, raw JSON in docs/spikes/s8/). FACTS P6/P7 (API, units, geo/terms).
- `/api/jupiter?category=` — server-side read-only proxy (GET /events only; `x-api-key` from env JUP_API_KEY if set, never logged; keyless 0.5 req/s otherwise; 120 s cache). No order/claim/close endpoints exist in the code.
- External cards: EXTERNAL badge, "via Jupiter · Polymarket", top 3 outcomes YES/NO from buyYes/buyNoPriceUsd (micro-USD), their own volume (never merged), "View on Jupiter ↗" to jup.ag/prediction (hidden for US/KR/AU), UNAVAILABLE state on API failure. Safety filter hides deaths/health/relationships/crime/religious-prophecy titles; sports/esports excluded.
- Home: hero "Predict the world. Protect what matters." → MarketsBoard (Trending · AI · Technology · Economy · Crypto · Energy · Metals · Currency · Culture · World). NATIVE cards say "Devnet · seeded demo liquidity · test-USDC". Explore uses the same board + price feeds.
- Evidence: local run — every category returned real events (e.g. Economy "Fed Decision in December?" 25 bps YES 98¢; AI "OpenAI IPO by…?"); Metals/Energy external = none (native only).
- JUP_API_KEY not set yet (keyless works). Next: asset pages (GOLD/SOL/BTC).

## Tue 8 Dec ~10:10 WAT — §3 asset pages + §7 nav
- `/asset/gold|sol|btc`: Pyth price + trading hours, Phoenix mark / funding interval / max leverage / taker fee (mainnet read-only; funding *rate* not exposed → stated), native strike ladder with live YES/NO quotes, ProtectedPosition (Phoenix position discovery or typed position → recommended cover → payoff chart from live AMM quote → Guard alert), Lock link (`/lock?symbol=`), geo-gated "Open on Phoenix".
- Protected Perps body extracted to `components/ProtectedPosition.tsx` (perps page unchanged in behaviour).
- Payoff label now "Excludes funding, fees, slippage and earlier liquidation." `tests/payoff.test.mjs`: the paste's gold example → −105.26 / −23.26. `node --test tests/*.test.mjs` → 9 pass, 0 fail.
- Nav: Markets ▾ (All, Gold, Solana, Bitcoin) · Perps ▾ · Protect ▾ · Together ▾ · Portfolio.
- Evidence (local): gold page showed Pyth 3,776.68, Phoenix GOLD mark 3778.2, funding every 1h, 25×, taker 0.035%, ladder "below 3,719.96 · YES 50¢ NO 50¢".

## Tue 8 Dec ~10:30 WAT — §4 Gold flagship + §5 Canopy Local
- XAU settlement path = the same Pyth push account already used by the settled gold market (feeds.json, 23/5 NY hours). New gold markets expire 17:00 UTC (18:00 WAT), inside trading hours and before gold's daily break at 22:00 WAT:
  - BELOW 3,735.715 cover `Eu4bEvmzjgGYRj2hpcbbxa2sMNDVDdVSyCbYtCdfwAhn` create `2EQK2xP1…` seed 200 `3X9zNbVP…`
  - BELOW 3,697.981 cover `6BGkjZgk8uw38pgiJwU373DLBGpGNJVt733TSSEFEFjR` create `3gKQPKev…` seed 200 `49Zg8h8v…`
  - ABOVE 3,811.184 cover `5qgWXjwaTzEh2SsMMmMUKRUtmBebpM7nz1bjica4GM7Z` create `3yrJTqU2…` seed 200 `4ANSu8jP…`
  (spot at creation 3,773.450; created from the VPS with the admin key)
- **Gold buy on devnet (independent wallet 5NzJ…Ri3D, from the browser):** 10 test-USDC → 19.69124 YES on Eu4bEvmz…, tx `3ZkM2yuoP2gBrzbRvdFYguWQ7NJFCfJqXCk2vLcUsAMUHXbTMXD2QpQUXYPF2435jFG4TqN2ARmP4PRJLMV1i5qm` (meta.err null; test-USDC 55 → 45).
- Gold journeys on /asset/gold: (1) saver buys BELOW cover from the ladder; (2) perp trader — Phoenix GOLD position discovery or typed position → cover + payoff + Guard; (3) business sizes a GOLD hedge in Lock → geo-gated Phoenix link.
- `/local`: config/countries.json (NG, GH, KE, GB, NL, US: currency, risks, verified official links, Phoenix/Jupiter flags; no prices). Fuel calculator from the user's own units × price × %, in local currency. Honest instrument list (oil ROADMAP; WTI perp proxy hedge only where Phoenix allowed; no NGN/GHS/KES/GBP feed; gold + EUR/USD LIVE; Jupiter economy markets "Informational, not a hedge").
- Evidence: browser run, 1000 units × 2 × 10% → 2,000/mo, +200/mo, +2,400/yr in NGN, GHS, KES, £, €, US$; UK and US show "Not available in …" instead of a perp link. `node --test tests/*.test.mjs` → 12 pass.

## Tue 8 Dec ~10:36 WAT — JUP_API_KEY live
- Human created a Jupiter **server** key; copied from local .env into Vercel Production via `vercel env add` (value never printed), redeployed. Live `/api/jupiter?category=Crypto` → `keyed: true`, 6 events, not unavailable.

## Tue 8 Dec ~11:00 WAT — Expanded spec: economy resolver (code), Perps destination, Together, Local 8 countries
- Human approved native inflation/economy markets ("build what is left … exactly as described"). New program `canopy_economy` (programs/canopy_economy, ID `BSCtsTVk19jN3tmsuEuMbUEnZ8ymUYhgBTd6udiQHUFk`): permissionless create (country, indicator, period, official source URL, comparator, threshold, close, deadline), `attest_and_resolve` by the configured attester — the program compares the figure to the stored threshold and CPI-resolves the pm-AMM; `mark_unresolved` after the deadline; no admin override. pm-AMM unmodified. Built on VPS SBPF v3 (e_flags=0x3, 225,064 bytes); rule tests 9/9 (`cargo test -p canopy_economy --lib`). **Not deployed yet**: deployer has 0.20 devnet SOL, deploy needs ~1.2; human is sending devnet SOL.
- Scripts: `scripts/lib/economy.mjs`, `scripts/admin/economy.mjs` (init | create | attest | list; attest takes the figure + evidence URL you give it, never invents one).
- App: `/economy/[market]` page (rule, official source, trust assumption, attested figure + evidence), EconomyCard on the board (Economy/Trending) and Local; BuyPanel `condition` prop.
- `/perps` is now the Perps destination: 5 Phoenix markets (mark, leverage, fee, funding interval), protection status per market, open Canopy market counts, your Phoenix positions → protection; Protected Perps moved to `/perps/protected?feed=`.
- Together hub (Predict Together, Circles, Protect Together, Share cards, Pools), market requests (`/request`, link-only), Circles with a name + economy markets + up to 6 external events (`/api/jupiter?ids=`).
- Local: + Argentina, Turkey; UK + Bank of England, Ofgem (all sources HTTP 200, 8 Dec ~11:35 WAT); per-country economy-market list with "request it" where none exists.
- Evidence (local browser): /perps shows SOL 60.09, BTC 47588, WTIOIL 81.6, GOLD 3781.2, EURUSD 1.08541 Phoenix marks; Circle `?n=AI Builders&x=POLY-770450` renders the Fed event via Jupiter.

## Tue 8 Dec ~11:05 WAT — canopy_economy deployed to devnet
- Human sent 5 devnet SOL to the deployer. `solana program deploy` → `284z74QiTmCmzFHvEwzYLGGYVmi8r54yCm2E1QK6BEBJdYQikm5cEhpg1RjwVyxPp8CPfXM1wfG7esth89YrLd1P`; program `BSCtsTVk19jN3tmsuEuMbUEnZ8ymUYhgBTd6udiQHUFk` (ProgramData `JBwfCAAJ…`, slot 530785457, upgrade authority 8VBN…).
- `initialize_config` → `42LARjGaAA92X2UC9uKidXmwv6eGJ1enGU22JhkHnAs1PMJfU7XRbkXnGkMPzaqVHKkjuAVRKgs9BuwcJ2ZCA5ja`; config `52QFZoXT…`, attester = 8VBN… (Canopy team key on devnet — disclosed in the UI as the trust assumption).
- Next: human supplies demo market(s) (question, official source, published figure) → create → buy → attest → claim.

## Tue 8 Dec ~13:35 WAT — First native economy market settled from an official figure
- Human approved three economy markets using official figures looked up from ONS and BLS (FACTS E1–E6). All created and seeded with 100 test-USDC.
- Demo market "Will the UK's CPI 12-month rate for October 2026 be above 3.5%?" (pm `GKcejHjr…`):
  - The browser wallet 5NzJ…Ri3D bought YES: 10 test-USDC → 19.361164 YES, tx `2qqa3cN9fzAJW8wS7xMArXPzoqEpWyZXadDzo9KZQrP2n8JuWuNYQZ8sQzsNy3yR8gM9DTmkaBPWpeHdwzfCeH2M`.
  - Attesting before close was rejected (TradingStillOpen).
  - After close, the attester submitted the ONS figure 3.6%. The program compared it with 3.5% and resolved YES, tx `TpBeXQxm8a86jqrfwNUQVumFFb6NMByhWZJpsGTCuxbw64WDTDSHa7FsTZ88qL2QPCcXh7AWm3DHMhp2nxxf3dX`.
  - The page shows: RESOLVED · YES won · "Published figure 3.6% vs threshold 3.5%" plus the evidence link and hash.
- **Claim NOT done:** the browser pane's storage was reset when the app session restarted, so the demo-wallet key for 5NzJ is gone (it was never saved anywhere else, by design). Its 19.36 YES can't be claimed. The pm-AMM claim path itself has been proven on earlier Pyth markets.
- UI: question wording now uses month names and units ("October 2026", "3.5%").
- Next: decide whether to run a second short demo market (create → buy → attest → claim). Update the docs (README, LIMITATIONS, SUBMISSION). Gold regression at ~18:05 WAT.

## Tue 8 Dec ~13:45 WAT — Official-data market: full cycle incl. claim
- Human approved a second short demo market so the claim step is shown ("Yes, create it").
- "DEMO 2" pm `5QqEWkyN…`:
  - Create, then seed 100 test-USDC.
  - The browser demo wallet 2JQ3…2qEK buys YES: 9 test-USDC → 17.433768 YES, tx `4Zizb4ni…`.
  - Close, then attest the ONS 3.6%. The program resolves YES, tx `5SmSmn4z…`.
  - The browser shows "Claim 17.43 test-USDC". Claimed, tx `4r7LNdAr…`, test-USDC 91 → 108.433768.
  - Every transaction verified with getTransaction (err null). FACTS E7.
- The new demo wallet got 0.05 devnet SOL from the faucet wallet. The first quote failed with InvalidAccountForFee because the wallet had 0 SOL. The UI "Get test-USDC" button doesn't add SOL; the nav "demo wallet" button does.
- Next: README, LIMITATIONS and SUBMISSION updates for Economy, Perps, Together and Local, plus the claim corrections. Gold regression at ~18:05 WAT.

## Tue 8 Dec ~14:30 WAT — SDK, MCP, Opinions, live-site check, docs
- **SDK** (`sdk/`): read-only facade bundled from `app/src/lib` (no logic duplicated): native/economy markets, quotes, Smart Cover, protection quote, fuel/inflation exposure, perp analysis, Phoenix, Jupiter, portfolio, opinions, `verifySettlement` (rule + evidence hash; recomputed hash matches on-chain). Run: `sdk/examples/quickstart.output.txt`. Not published.
- **MCP** (`mcp/`): 14 read-only tools on the SDK; demo with the official client: 15 calls, 0 errors (`mcp/demo-output.txt`). Connection instructions for Claude Code and Claude Desktop from the official docs (FACTS D4).
- **Opinions:** free YES/NO per market (on-chain reference transfer, devnet fee only), on market and economy pages; vote and change of vote tested (FACTS O2). Opinion.trade API checked: keyless and works, but BNB Chain and geo-restricted, so not integrated (O1).
- **Live site** (https://canopy-six-ochre.vercel.app, deploy of `a78768e`): 20 routes HTTP 200. Rendered and checked: home (NATIVE + EXTERNAL), economy page (resolved, evidence, Opinions), Perps (5 Phoenix markets, geo gate), Local (all 8 countries; UK/US show economy markets, perp link hidden), request link, Circle invite (economy + external), Pools, demo wallet onboarding ("Demo wallet ready"). Mobile 375 px: no horizontal overflow on home, perps, local, asset/gold, economy, circle.
- Issue: the public devnet RPC rate-limits (429) and slows pages (FACTS R1); a private RPC needs the human's decision.
- Docs: README (identity, status labels, economy proof, settlement, SDK/MCP), LIMITATIONS, SUBMISSION, DEMO updated. Unit tests: 12 pass.
- Next: gold regression ~18:05 WAT; human records the video and submits.

## Tue 8 Dec ~14:25 WAT — Portfolio includes economy markets
- Regression check found Portfolio read only price markets. It now merges Canopy Economy markets (title = the economy question, link → `/economy/…`). Local browser run, wallet 2JQ3…: History shows "Buy YES … UK CPI Oct … −9.00" (`4Zizb4ni…`) and "Claim … +17.43" (`4r7LNdAr…`); "Claimed so far 17.43". Typecheck clean; unit tests 12 pass.

## 2026-12-08 14:45 WAT — Early selling + market health
- Changed: SellPanel (market + economy pages): sell YES/NO 10–100% via unmodified pm-AMM swap_yes_no + redeem_pair, live simulated quote, 1% slippage floor, cover warning on YES. MarketHealth card: LP split (Canopy seed vs others), trades/volume, 1 vs 100 test-USDC price impact. SDK `marketHealth`, MCP `market_health` (15 tools).
- Evidence: sell YES `MSpYGmug…` (quote 5.02 = received 5.02), sell NO `44uwiJqU…` (4.95 = 4.95); docs/spikes/regression/sell_proof.json; MCP 16 calls 0 errors; JS 12/12; next build OK.
- Not done (cut for the 15:30 feature freeze): Signals, Creator Studio, referrals, recurring series, private-company discovery. Realized P&L per sale not shown.
- Next: commit, push, verify Vercel, live sell check; gold settlement ~18:05 WAT.

## 2026-12-08 ~15:10 WAT — Redesign + Canopy Shield
- Redesign merged (dbb068e): dark Canopy identity, sidebar/bottom nav, wordmark, landing, Connect your AI. No logic or contract changes.
- Canopy Shield (0e02c82): ML-DSA-65 signed settlement receipts, /shield verifier with tamper demo, SDK verifyReceipt, MCP verify_settlement_receipt. Evidence in docs/spikes/regression/REGRESSION.md.
- Not built: on-chain anchoring of receipt hashes, signed protection plans, PQ pool auth.
- Next: live check, gold settlement ~18:05 WAT, video + submission by 19:00.

## 15:50 WAT — Final test pass recorded
- Unit 19/19, build clean (31 routes), Rust 31/31 (VPS), SDK quickstart exit 0, MCP 16 tools/18 calls 0 errors, live routes 25×200.
- Live E2E: buy `3ri1sQLP…`, sell `3f9Fr7JL…` (quote = received). Shield tamper is rejected on live. Mobile /app has no overflow.
- 4 bugs found and fixed: portfolio sale-as-claim, cost basis after a partial sale, sale label (ac39df2, bd9802d), and React #418 hydration (a9d324e); after the fix, live /app loads with no console errors.
- Evidence: docs/spikes/regression/REGRESSION.md "Final pass" and final/.
- Next: gold markets settle ~18:05 WAT → claim and record; DEMO.md shot list; human records video + submits by 19:00.
