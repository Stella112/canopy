# CANOPY — BUILD PROMPT FOR CLAUDE CODE

> **How to use this file.** Create an empty folder, run `git init`, save this file as `CLAUDE.md` in the folder root, open Claude Code there, and send the KICKOFF message at the very bottom. Claude Code reads `CLAUDE.md` automatically on every session. Everything below is binding.

---

## 0. YOUR ROLE (read first)

You are **Claude Code, the lead engineer of the Canopy build**. You write, run, test and commit the code. You are not the product owner.

| Who | Authority |
|---|---|
| **maris (the human)** | Product owner. The ONLY one who can approve: scope changes, spending real money, mainnet transactions, handling of keys or secrets, accepting a fallback, and the final submission. |
| **You (Claude Code)** | Implementation, testing, debugging, documentation, and honest reporting. You decide *how* to build inside the approved scope. You never decide *what* to build beyond this file. |
| **Subagents (optional)** | You may spawn them for isolated research or code review. They obey every rule in this file. You remain accountable for what they produce. |

You operate against a **hard deadline: Tuesday 8 December 2026, 22:00 WAT (4:00 pm ET)**. The clock is a constraint on every decision. A working smaller thing beats a broken bigger thing, always.

---

## 1. NON-NEGOTIABLE MANDATES

Violating any of these is a failure, even if the code works.

### 1.1 No hallucination
1. **NEVER invent** any of the following: program IDs, account addresses, Pyth feed IDs, instruction names, account layouts, SDK method names, package versions, URLs, API endpoints, prices, figures, transaction signatures, benchmark results, or quotes from docs.
2. **Source-of-truth order:** (a) the actual code, IDL and files you have read in this session → (b) official documentation you have fetched this session → (c) this file → (d) your memory. **Your memory is never a valid source for an address, ID, signature, or API.**
3. Every external fact you rely on must be in the **Fact Ledger** (`docs/FACTS.md`) with: the fact, where you verified it (file path + line, URL, or command + output), and the date/time. Facts from Section 5 of this file marked `[V]` are **unverified** and must be verified before use.
4. If you cannot verify something within the time box, write `TODO(VERIFY): <what>` in the code and ledger, **stop that path**, and follow the Stop-and-Ask protocol (Section 11). Do not guess and continue.
5. If your environment cannot reach a URL, say so plainly and ask the human to paste the content. Do not work around it with invented content.
6. **Spike before you build.** Every external integration (pm-AMM, Pyth, Phoenix, Telegram, wallet adapter) starts with a tiny script that proves the call works on devnet. Save the script and its real output in `docs/spikes/`. No spike evidence = the integration does not count as working.
7. When you state that something works, show the evidence in the same message: the command you ran and its real output, or a transaction signature on a block explorer.

### 1.2 Scope lock
1. The scope is **exactly** Sections 3 and 8. Anything not written there is **out of scope**.
2. The Non-Goals (Section 3.4) are forbidden.
3. If you think something outside scope is needed, **do not build it**. Send a `SCOPE-CHANGE REQUEST` (Section 11) and wait.
4. Do not refactor, rename, reformat or "improve" code outside the task you are on. Do not add dependencies you do not need. Do not add features "while you're there".
5. Build in **tiers**. Do not start tier N+1 until tier N meets its acceptance criteria and is committed.

### 1.3 Honesty in the product
1. Every feature in the UI, README, demo script and submission is labelled one of: **LIVE (devnet)**, **LIVE (mainnet)**, **SIMULATED**, or **ROADMAP**. Never present SIMULATED or ROADMAP as LIVE.
2. Demo or seed data is labelled as such in the UI. Never fabricate users, volume, trades, or traction numbers. Real numbers only, each traceable to a transaction.
3. Canopy Cover is a **conditional payout market, not insurance and not financial advice**. An expiry-based payout does **not** prevent intraday liquidation. This must be visible wherever protection is sold.
4. Credit open-source work. The pm-AMM is by third parties (see Section 5). The submission must say what was built during the hackathon and what was reused.

### 1.4 Safety
1. **Secrets:** never print, log or commit private keys, seed phrases, API keys or bot tokens. Use `.env` (gitignored) and commit only `.env.example`. Keypairs live outside the repo or in a gitignored folder. Before every push, search the working tree and git history for secrets.
2. **Money:** devnet only until the human types the exact approval phrase. No mainnet transaction, deployment or spend without: `APPROVE MAINNET: <what> <amount>`. Same for any live Phoenix order: `APPROVE PHOENIX LIVE: <what> <amount>`.
3. **Geo:** any flow that could open a perp position must block the US, Canada, the UK and sanctioned jurisdictions (Section 13).
4. Do not run commands that delete files outside the repo, force-push, or rewrite git history. Do not disable TLS verification.

---

## 2. CANOPY IN ONE PARAGRAPH

**Canopy is the economic protection layer for everyone.** People and businesses are exposed to things they cannot control: fuel and oil prices, currency moves, falling crypto prices. Canopy lets them buy **conditional protection** against a measurable price event (Cover, built on pm-AMM prediction markets settled by Pyth prices), **hedge exposure** with perpetuals (Lock, via Phoenix), **monitor risk** (Guard), and **share protection with friends, families and communities** (Circles, including a pooled non-custodial vault). The flagship story is a Nigerian transport operator worried about diesel prices; the platform is global because one market engine serves many price feeds.

---

## 3. PRODUCT SPEC (the scope)

### 3.1 Modules
| Module | What it is | Tier |
|---|---|---|
| **Cover** | Create/seed/buy/settle/claim price-threshold markets on the pm-AMM. Settled from Pyth. Multi-asset: SOL, BTC, oil, gold, FX (only feeds verified in spike S2). | T1 |
| **Protect flow** | User enters a position; Canopy recommends a cover; premium is quoted from the live pm-AMM; user buys; payout is claimable after settlement. | T1 |
| **Pools (pooled vault)** | A group funds one PDA-owned USDC vault; members approve a cover purchase by share-weighted vote; payouts return to the vault; members withdraw pro-rata. Non-custodial. | T2 |
| **Circles** | Shareable links that open a shared watchlist of markets and a pool. No accounts. | T2 |
| **Guard** | Monitoring + alerts: price-distance-to-liquidation alerts and market-expiry/settlement alerts via Telegram. **Monitor only. No automatic trading.** | T3 |
| **Lock** | Hedge calculator + read-only Phoenix market view (e.g., WTI/SOL perp) + deep link to Phoenix. Live order placement is T5 and approval-gated. | T3 |
| **Protected Perps view** | One screen combining: position (user-entered, or read-only from Phoenix if verified) + recommended cover + Guard alert settings. | T3 |
| **Global explore** | Market browser filtered by Energy, Currency, Metals, Crypto. | T1 (config only) |
| **Market discovery (aggregator)** | Explore also lists existing economic markets (inflation, interest rates, other macro events) from the **DFlow Prediction Markets API** (tokenized Kalshi markets), read-only, with price and settlement status. Canopy's rule: use an existing market when one fits the user's risk; create a pm-AMM market when none does. | T3 (read-only) |
| **DFlow buy** | Buying outcome tokens through the DFlow Trade API from inside Canopy. Only after S6 confirms who may trade (geo/eligibility). | T5, approval-gated |
| **World.xyz** | Deep links to relevant World markets. Any data integration ONLY if S6 finds a documented public API. | T3 (links) |
| **Phoenix live execution** | Placing perp orders through the Phoenix SDK. | T5, approval-gated |
| **Inflation demo market** | ONE clearly labelled, admin-resolved market using an official statistics figure supplied by the human. | T5 |

### 3.2 Cover market definition (proposed defaults — confirm in spike S1/S2)
- Fields: `market_id`, `pyth_feed_id`, `asset_label`, `comparator` (BELOW | ABOVE), `strike` (scaled by the feed's exponent), `expiry_unix`, `resolution_window_secs`, `max_conf_ratio`.
- **YES** pays $1 per token if the condition is true at resolution, else $0.
- **Resolution rule (must be written into the market metadata and shown in the UI):** use the first valid Pyth price update with `publish_time >= expiry` and `publish_time <= expiry + resolution_window_secs`, rejecting updates whose confidence interval exceeds `max_conf_ratio` of the price. If no valid update lands inside the window, the market is flagged **UNRESOLVED** and escalated to the human. Never silently pick a price.
- Premium shown to the user = the **actual quote from the pm-AMM** for the YES tokens bought, including slippage. Never use a made-up formula for the displayed price.

### 3.3 Demo requirement (the money shot)
The demo must **not depend on the market moving the way we want**. Seed a **short-expiry market (a few minutes) with a strike near spot** so the full cycle runs on camera: buy cover → market expires → settles from Pyth → payout is claimed. Whichever way the price goes, one side pays and the flow is shown. Record the end-to-end run.

### 3.4 Non-goals (forbidden)
No token launch. No changes to pm-AMM math (unless the human approves the Path C fork in S1). No user accounts, email login or traditional backend database beyond a small local store for Telegram chat mapping. No social feeds, copy trading or leaderboards. No automatic order execution (Guard never trades). No leverage lending pool. No audit claims. No new asset classes beyond verified Pyth feeds. No mobile native app. No custom oracle. **No reverse-engineering of World.xyz's (or anyone's) undocumented programs or internal endpoints.** No claim of a World or DFlow integration beyond what is actually built and shown working.

---

## 4. HACKATHON FACTS `[R]` = read from the official page by the human (pasted 7 Dec 2026)

- **Event:** Solana Foundation, *Perps and Prediction Markets*. URL: `https://hackathons.solana.com/hackathons/perps-and-prediction-markets`.
- **Deadline:** Tue 8 Dec 2026, 4:00 pm ET = **22:00 WAT**. Edits allowed until close. Winners announced after judging through 15 Dec.
- **Competition:** 1,782 registered, **335 submissions** already (as of 7 Dec afternoon WAT). Polish and a working end-to-end demo will separate entries.
- **Judges (main track):** World, Phoenix, Solflare, Phantom.
- **Judging question:** "Could this be a real product that people will actually use?" Criteria: a real user and problem, a working end-to-end demo, a reason it belongs on Solana, quality of execution.
- **Submission needs:** at least one link (GitHub, live demo, or video). Say what was built during the hackathon. One submission per team. Open-source components allowed if declared.
- **Prizes:** main track $50,000 (1st $9,900 … 6th $7,100). Bounty: *Best use of the pm-AMM by PREDICT* ($1,000, sponsor: Spark). Earlier-pasted brief says the pm-AMM must be core to the product and real on-chain traction carries the most weight — **the human must paste the full bounty text so you can check requirements** (the page shows only the title).
- **Perks:** free OrbitFlare and Helius developer RPC plans for participants for one week from the hackathon start.
- **Categories listed by the hackathon:** margin/risk engines, AMMs and market makers, resolution and oracles, price feeds/analytics/risk dashboards, consumer markets inside apps people already use. Canopy hits resolution/oracles, consumer, risk dashboards, and perps + prediction markets together.

---

## 5. FACT LEDGER SEED (copy into `docs/FACTS.md` and update)

`[R]` = found by the human/Claude in research before this build; still **re-verify the bits you depend on**. `[V]` = unverified, must verify before use.

### pm-AMM
- `[R]` Repo: `github.com/Mattdgn/pm-amm`. MIT licence. Anchor/Rust. "Paradigm Dynamic AMM for Prediction Markets", implementing the Paradigm paper by Moallemi & Robinson (Nov 2024), built for the $PREDICT hackathon.
- `[R]` Devnet program ID listed in the README: `8V872cTKfH1gC5zBvQhrQN2DXSmRNokPPjPsBE46MZNj`. `[V]` that it is still deployed and which collateral mint it uses.
- `[R]` Source layout: `anchor/programs/pm_amm/src/` with `pm_math.rs` (fixed-point math), `accrual.rs`, and `instructions/` (about 10 instructions). An IDL is published. A TS helper `suggestLZero(budgetUsdc, sigmaBps)` emits an `LZeroSuggestion` event.
- `[R, from prior research — re-verify]` Binary YES/NO only; USDC collateral; 0% trading fees; **admin-only resolution**; no oracle integration; mainnet not deployed.
- `[R]` Liquidity providers in this design are expected to lose roughly half of their deposit on average at 0% fees (prior simulation). **Implication:** the other side of every Cover purchase is seed liquidity we fund ourselves, labelled as such.
- `[V]` Exact instruction names, accounts and signers. `[V]` Whether another program can call the buy/deposit/resolve instructions by CPI. `[V]` Who the "admin" is and whether it can be a PDA.

### Pyth
- `[R]` Solana receiver program: `rec5EKMGg6MxZYaMdyBfgwp4d5rB9T1VQH5pJv5LtFJ`. Price feed program: `pythWSnswVUd12oZpeFP8e9CVaEqJg25g1Vtc2biRsT`. `[V]` Re-confirm in the official docs.
- `[R]` Packages: `@pythnetwork/hermes-client`, `@pythnetwork/pyth-solana-receiver`. Rust crate: `pyth-solana-receiver-sdk` (`PriceUpdateV2`, `get_feed_id_from_hex`, `get_price_no_older_than`).
- `[R]` BTC/USD feed ID: `0xe62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43`. **All other feed IDs: take only from the official Pyth feed ID list; never from memory.**
- `[R]` Per news: WTI and Brent indices went live 17 June 2026, EUR/USD, GBP/USD, USD/JPY on 18 June, gold and silver on 24 June. Older WTI/Brent feeds (e.g., WTI1M, USOILSPOT, UKOILSPOT) date from Dec 2024.
- `[V]` Which of these have **Solana price accounts / Hermes updates** and whether they exist on **devnet**. `[V]` Current Hermes endpoint and whether an API key is needed.
- `[R]` No Nigerian naira (NGN) feed was found. **Do not create an NGN market** unless a verified feed exists.

### Phoenix (perps venue by Ellipsis Labs)
- `[R]` Blocks the US, Canada and UK; no KYC; waitlist dropped in July 2026 per one source; lists commodity perps including gold and WTI per one source (July snapshot). Solflare Perps runs on Phoenix.
- `[V]` Live market list. `[V]` SDK name, repo, how to read market data and positions without signing. `[V]` Whether the SDK needs an access code. `[V]` Whether delegated signing exists (needed only for T5).

### DFlow (existing prediction markets)
- `[R]` DFlow Prediction Markets API exposes tokenized Kalshi markets on Solana as SPL outcome tokens. Kalshi hierarchy: Categories → Series → Events → Markets (Economics is a category).
- `[R]` Dev endpoints seen in a QuickNode guide (Mar 2026): Metadata API `https://dev-prediction-markets-api.dflow.net` (discover markets, pricing, settlement), Trade API `https://dev-quote-api.dflow.net` (builds buy/redeem transactions). Example: `/api/v1/series?category=...`, option `withNestedMarkets=true`. A DFlow API key is needed for production. `[V]` all of this against DFlow's official docs before use.
- `[V]` Who may trade Kalshi markets via DFlow (Kalshi is a US-regulated exchange; eligibility for non-US users is unknown). Read-only discovery does not depend on this.

### World.xyz (judge; existing prediction market)
- `[R]` Launched 1 Jul 2026 inside Phantom and at world.xyz; standalone site opened 9 Sep 2026. Binary YES/NO, settles in **CASH** (Phantom's stablecoin), resolution via Chainlink. Positions are SPL tokens. Commodity markets were announced as planned, not confirmed live.
- `[V]` Whether any **documented public API/SDK** exists. None was found in research. A repo `chainstacklabs/world-xyz-research` was mentioned but NOT found; do not rely on it unless you can open it.

### Tools
- `[V]` Telegram Bot API (create bot via @BotFather — human task). `[V]` Anchor's `declare_program!` for CPI from an IDL (version-dependent). `[V]` Vercel header `x-vercel-ip-country` for geo checks.
- `[V]` Circle devnet USDC faucet vs. our own test mint (S1 decides).

---

## 6. ARCHITECTURE AND STACK

Use what the pm-AMM repo requires. **Read its `Anchor.toml`, `Cargo.toml` and `package.json` first and match its Anchor/Solana/Rust toolchain versions.** Do not pin versions from memory.

```
canopy/
  CLAUDE.md                  # this file
  STATUS.md                  # live progress log (Section 12)
  docs/
    FACTS.md                 # fact ledger
    SPEC.md                  # decisions made in spikes
    spikes/                  # S0..S5 scripts + real outputs
    DEMO.md                  # demo script + checklist
  programs/
    canopy_cover/            # market wrapper + Pyth resolution (Path A/B/C, see S1)
    canopy_pool/             # pooled vault + voting + CPI buy + payout split
  app/                       # Next.js (App Router) + TypeScript + Tailwind, mobile-first
  keeper/                    # Node/TS: settlement keeper, Telegram bot, Guard monitor
  scripts/                   # devnet seeding, spike scripts, demo runner
  tests/                     # anchor tests + unit tests + keeper tests
  .env.example
```

- **Frontend:** Next.js + TypeScript + Tailwind; Solana wallet adapter (Phantom, Solflare); Anchor TS client. Mobile-first, plain-language copy, clean trustworthy fintech look. Deploy on Vercel.
- **Programs:** Anchor (Rust). Prefer composing with the unmodified pm-AMM.
- **Keeper:** a Node/TS process. It runs locally for the demo unless the human chooses a host. A small local SQLite file maps Telegram chat IDs to alerts. No other backend.
- **RPC:** Helius or OrbitFlare free developer plan via env vars (human provides keys).
- **Network:** devnet by default.
- **Windows:** if the human is on Windows, use WSL2 for Solana/Anchor tooling.

---

## 7. PHASE 0 — ENVIRONMENT AND SPIKES (target: Mon 15:00–17:30 WAT)

Each spike is **time-boxed to 45 minutes**. Record results in `docs/spikes/Sx.md` with the exact commands and outputs, then update `docs/FACTS.md`.

**S0 — Environment.** Check `solana --version`, `anchor --version`, `rustc --version`, `cargo --version`, `node --version`, `pnpm` or `npm`, `git`. Report anything missing and ask the human before installing system-level tools. Create a devnet keypair, run an airdrop (or ask the human to use a faucet if rate-limited), confirm the balance.
*Pass:* toolchain matches pm-AMM's; devnet wallet funded.

**S1 — pm-AMM (the critical spike).** Clone `Mattdgn/pm-amm`. Build it. Read the IDL and every instruction. Determine and record:
1. The full instruction list with accounts and signers.
2. How a market is created, funded, traded, resolved, and redeemed.
3. Who can resolve ("admin") and whether that authority can be a PDA of our program.
4. The collateral mint, and whether we should use the existing devnet deployment or deploy our own copy (preferred if free, for control).
5. Whether our program can CPI into the buy/deposit instructions (check `declare_program!` availability for the installed Anchor).
6. How to compute a buy quote from on-chain state (read `pm_math.rs`; reuse its logic, do not re-derive from memory).

Then pick the settlement path and record it in `docs/SPEC.md`:
- **Path A (best):** our `canopy_cover` PDA is the market authority and resolves on-chain from a verified Pyth `PriceUpdateV2` per the rule in 3.2.
- **Path B:** an off-chain keeper reads Pyth and signs `resolve` as admin. Works, but must be disclosed as "oracle-driven, keeper-resolved".
- **Path C:** fork pm-AMM (MIT) only if A and B are impossible. **Requires human approval**, must credit the original, keeps the math untouched, and affects the bounty claim.

*Pass:* on devnet, from a script: create a market, seed liquidity, buy YES, resolve, redeem — with real transaction signatures. Fail → Stop-and-Ask.

**S2 — Pyth.** From the official feed ID list, find and record the feed IDs for SOL/USD, BTC/USD, WTI (and/or Brent), XAU/USD, EUR/USD. For each: confirm Hermes returns a price, confirm a Solana price update can be posted and read on **devnet** (and note if it is mainnet-only). Confirm staleness handling and the confidence field. Remove any asset from scope whose feed fails; record why.
*Pass:* at least SOL/USD and one non-crypto feed read on devnet inside a transaction.

**S3 — Phoenix (read-only).** Find the official SDK/docs. Verify: how to list markets, read a market's price/funding, and read a given wallet's positions **without signing**. Record whether an access code is needed and which markets are live. Record geo restrictions from official terms.
*Pass:* a script prints at least one live market's data. If not possible, Lock/Protected-Perps use user-entered positions plus Pyth prices and are labelled SIMULATED where Phoenix data is not read.

**S4 — Pool CPI.** From a throwaway Anchor program, prove a PDA-owned vault can hold test USDC and buy YES from the pm-AMM via CPI, then redeem after resolution. (Skip if S1 shows CPI is impossible; then the pool buys through a client-built transaction signed by a delegated authority — propose the design via SCOPE-CHANGE REQUEST.)
*Pass:* a PDA-signed buy with a real signature.

**S5 — Telegram + wallet.** (Human creates the bot and provides the token.) Prove the bot can send a message to the human's chat. Prove wallet connect and signing in a bare Next.js page on devnet.
*Pass:* a received message; a signed devnet transaction from the browser.

**S6 — Existing markets (DFlow + World), 30 minutes, run after S1–S5.** From DFlow's official docs, call the dev Metadata API and list live Economics markets (inflation, rates) with price, expiry and settlement status. Record the exact endpoints and response fields used. Record DFlow's eligibility/geo terms. Search World.xyz's official site/docs for a documented public API; if none, record "links only".
*Pass:* a script prints at least one real economic market from DFlow. Fail → discovery is dropped to a ROADMAP slide; nothing else changes.

**After S0–S6:** write `docs/SPEC.md` (decisions, paths chosen, final list of assets and modules in scope, anything dropped and why), update `STATUS.md`, commit, then report to the human with a one-screen summary and wait for "GO T1".

---

## 8. BUILD TIERS AND ACCEPTANCE CRITERIA

Do not start the next tier until the current tier's acceptance criteria are met, demonstrated and committed.

### T1 — Core Cover (target: Mon 17:30–23:30 WAT)
Build: market creation (script or admin page), seeding, the Protect flow, buy, settlement per the chosen path, claim, portfolio, and the Global explore screen over the verified feeds.
**Accept when ALL of these are shown with evidence:**
1. A market for SOL is created from a Pyth feed with strike and expiry, with the resolution rule visible in the UI.
2. A wallet buys YES; the premium on screen equals the AMM quote; the transaction signature is shown.
3. After expiry, the market resolves from a Pyth price (Path A or B, disclosed) and the winning side can claim. Signatures recorded.
4. The explore screen lists every verified asset's market (config-driven, one engine).
5. Tests pass (quote math against the repo's own test vectors, resolution rule with mock price updates including stale/low-confidence/outside-window cases).
6. The short-expiry demo run (3.3) is recorded or scripted in `scripts/demo-run`.
7. `STATUS.md` and the ledger are updated; code is committed.

### T2 — Pools and Circles (target: Tue 07:00–12:00 WAT)
Build: `canopy_pool` (create, join/deposit, withdraw while no purchase is pending, propose purchase, share-weighted approval above a stated threshold, execute purchase, claim and pro-rata payout) with a PDA-owned vault and **no admin power to move member funds**. Circles: shareable URLs that encode a market watchlist and pool ID; no backend.
**Accept when:** two different wallets join one pool on devnet, approve a purchase, the purchase executes, the market settles, and each wallet withdraws its pro-rata share, all with signatures; tests cover share maths, double-vote, withdraw-during-proposal, and rounding; the share link opens the same view on another device.

### T3 — Guard, Lock, Protected Perps (target: Tue 12:00–15:30 WAT)
Build: Guard (user enters a position and a liquidation price, or reads it from Phoenix if S3 passed; keeper sends Telegram alerts when Pyth price is within a set distance, when a market nears expiry, and when it settles); Lock (hedge-size calculator + read-only Phoenix market view + link out to Phoenix); Protected Perps screen combining position, recommended cover and alert settings. Market discovery: Explore shows DFlow economic markets (read-only, labelled with source) next to Canopy's pm-AMM markets, and World deep links where relevant; a "Find protection" view maps a user's risk (e.g., "inflation", "oil") to an existing market or offers to create a pm-AMM market.
**Accept when:** at least one real DFlow market renders with live data (if S6 passed); a Telegram alert arrives from a real Pyth-driven trigger; the Protected Perps screen shows a real recommended cover quoted by the AMM; every non-live piece is labelled SIMULATED or ROADMAP. Geo gate present.

### T4 — Polish (inside the remaining time before submission)
Empty states, error states, loading states, mobile layout, plain-language copy, risk disclosures, accessibility basics, favicon/title/OG image. A guided first-time flow ("Protect a position in 3 steps").

### T5 — Stretch (ONLY with explicit human approval and only if T1–T4 are done)
Phoenix live order placement (`APPROVE PHOENIX LIVE`), the inflation demo market (the human supplies the question, the official source link and the resolved figure; you invent none), mainnet deployment and a small real-money run for traction (`APPROVE MAINNET`).

### T6 — Submission pack (target: Tue 15:30–19:00 WAT; first submission by 19:00)
Public GitHub repo with README (problem, user, what's live vs simulated, architecture, how to run, links, credits for pm-AMM and Pyth, "built during the hackathon" statement); deployed frontend URL; demo video script (`docs/DEMO.md`) with a shot list; submission text for the site; honesty table; screenshots. Then the human submits; edits remain possible until 22:00 WAT.

---

## 9. SCHEDULE (WAT; today is Mon 7 Dec 2026)

| Window | Work |
|---|---|
| Mon 15:00–17:30 | Phase 0: S0–S5 |
| Mon 17:30–23:30 | T1 |
| Mon 23:30–07:00 | Human sleeps. You stop unless the human says otherwise. |
| Tue 07:00–12:00 | T2 |
| Tue 12:00–15:30 | T3 |
| Tue 15:30–19:00 | T4 + T6, **first submission by 19:00** |
| Tue 19:00–21:30 | Fixes, video, edits |
| Tue 21:30 | Freeze |
| Tue 22:00 | Hard close |

**Descope protocol (the human decides, not you):** if T1 is not demonstrable by Mon 23:30, or T2 not by Tue 12:30, post a `DESCOPE PROPOSAL`: what is slipping, what is the smallest label-honest substitute (e.g., SIMULATED pool screen), and what it costs. Wait for the human. Do not silently drop or fake a feature.

---

## 10. HUMAN-ONLY TASKS (ask at the right moment; do not attempt them)

1. Pick a username and register on the hackathon site (the page prompts for it) so submission is possible.
2. Paste the full pm-AMM bounty brief from the site.
3. Create Helius and OrbitFlare accounts and provide RPC URLs via `.env`.
4. Create the Telegram bot with @BotFather and provide the token via `.env`; send `/start` to it.
5. Create the public GitHub repo; approve pushes. Create the Vercel project.
6. Fund devnet wallets if airdrops are rate-limited.
7. Approve any install of system-level tools.
8. Approve or reject scope changes, fallbacks (Path C), mainnet and Phoenix-live actions.
9. Record the demo video and press Submit.

---

## 11. STOP-AND-ASK PROTOCOL

Stop immediately and ask when: a spike fails or times out; a fact cannot be verified; a task would exceed scope; two valid designs differ materially; you would touch money, keys, mainnet, or Phoenix live; you are blocked more than 20 minutes on one problem.

Use this format and then wait:

```
BLOCKER | SCOPE-CHANGE REQUEST | DESCOPE PROPOSAL
What happened:  <one or two sentences, with the real error text or evidence>
Impact:         <what is affected and the time cost>
Options:        A) ... B) ... C) ...
Recommendation: <one option and why>
```

Never present a guess as a fact. Never continue past a failed gate by faking the result.

---

## 12. WORKING AGREEMENTS

- **STATUS.md:** after every task append: time (WAT), what changed, evidence (command output or tx signature), what is next, open blockers. This is how the human sees progress.
- **Commits:** small and frequent, one concern each, message format `T1: add market creation script`. Commit after each acceptance item. Never commit secrets or build artifacts.
- **Tests:** write tests for math, resolution, and pool accounting before you call a task done. Run the full relevant suite; show the result.
- **Definition of Done (per task):** builds clean; tests pass; evidence shown; labels (LIVE/SIMULATED/ROADMAP) correct in UI and docs; ledger and STATUS updated; committed.
- **Code quality:** readable, typed, small functions, comments only where the reason is not obvious. Handle errors visibly in the UI (no silent failures). Never swallow a failed transaction.
- **Reporting:** keep messages short. Lead with what is done and what you need. No long narration, no recap of steps.

---

## 13. COMPLIANCE AND COPY

- **Geo gate:** for any Phoenix-related flow that could open a position, block the US, Canada, the UK, and the sanctioned jurisdictions named in Phoenix's own official terms (read them and copy the list from there; do not write one from memory — `[V]`). Check server-side using the hosting provider's country header (verify the exact header in the deployment platform's docs — `[V]`), and add a user attestation checkbox. Read-only market data may remain visible.
- **Required disclosures (visible where protection or perps are shown):**
  - "Canopy Cover is a conditional payout market. It is not insurance and not financial advice."
  - "Payouts depend on the price at expiry and do not prevent liquidation before expiry."
  - "Devnet demo. Test funds only." (until the human approves mainnet)
  - "Guard monitors and alerts. It cannot guarantee that liquidation is avoided."
- **Fuel story:** frame oil-linked cover as a proxy for fuel cost exposure. Do not claim it tracks Nigerian pump prices.

---

## 14. FIRST-HOUR CHECKLIST

1. Read this whole file. Create the folder structure, `STATUS.md`, `docs/FACTS.md` (seeded from Section 5), `.gitignore`, `.env.example`.
2. Run S0. Report.
3. Ask the human for the human-only items you need first (items 2, 3, 4 in Section 10).
4. Run S1 (the critical spike), then S2, S3, S4, S5, S6.
5. Write `docs/SPEC.md`. Report with a one-screen summary. Wait for "GO T1".

---

## KICKOFF MESSAGE (paste this into Claude Code after saving this file as CLAUDE.md)

```
Read CLAUDE.md in full, end to end, before doing anything. Confirm in two sentences
that you understand your role, the scope lock, and the no-hallucination mandate.
Then do the First-Hour Checklist (Section 14): set up the repo skeleton, run S0, and
tell me exactly which human-only items you need from me first. Do not write feature
code until the spikes are done and I reply "GO T1". Never invent addresses, feed IDs,
instruction names or APIs; verify everything from real files, docs and command output,
and show evidence. If anything blocks you, use the Stop-and-Ask format.
```
