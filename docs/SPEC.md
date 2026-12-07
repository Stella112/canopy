# SPEC — decisions from spikes

Draft, updated after each spike. Final version after S5, then wait for **GO T1**.

## D1. pm-AMM deployment and interface (S1, Mon 15:40 WAT)

- Use the **deployed devnet program** `8V872cTKfH1gC5zBvQhrQN2DXSmRNokPPjPsBE46MZNj` ("Sprint 20"). We do not deploy our own copy: its source is not public (only an older version is), see S1 §10.
- Client interface: **`docs/spikes/s1/pm_amm_sprint20_idl.json` only**. Do not use the on-chain IDL account, `app/src/lib/pm_amm_idl.json`, or `anchor/tests` (all older).
- All pm-AMM transactions carry `ComputeBudgetProgram.setComputeUnitLimit(1_400_000)`.
- **Disclosed risk:** the program is upgradeable by a third party (`CYoaBP3Z35zTpYdU7RSExrjtVtpv9ntVUe9R1Mq7gUfw`). If it is upgraded or closed before judging, Canopy's markets break. Mitigation: none in our control. State it in the README.

## D2. Collateral

- Canopy's own 6-decimal **test-USDC** mint, created by our devnet wallet. UI labels it **"Test USDC (devnet)"**. No Circle faucet needed.

## D3. Buying cover and the displayed premium

- BUY YES = one atomic tx: `mint_pair(δ)` + `swap_yes_no(NoToYes, δ, min_out)`.
- Displayed premium = **`simulateTransaction` of that exact tx** (the AMM's own result). Send with `min_out` = 99% of the quoted swap leg; show quote and executed amounts.
- S1 evidence: pay 10 → quote 19.395940 YES, received 19.394145 YES.

## D4. Settlement path — DECIDED: Path A (proven in S4)

| Path | Status |
|---|---|
| **B** (keeper reads Pyth, wallet authority signs `resolve_market`) | **Proven mechanically in S1** (wallet authority resolved; sig `2jonEoCB…`). Needs the Pyth read (S2). Disclosure: "oracle-driven, keeper-resolved". |
| **A** (`canopy_cover` PDA is market authority; resolves on-chain from `PriceUpdateV2` via CPI) | **Proven on devnet in S4**: PDA-authority `initialize_market` via CPI (`3vf5QK6m…`), `resolve_from_pyth` via CPI with window/Full/conf checks (`3xQtB7TQ…`), early resolve rejected (`OutsideResolutionWindow`). Disclosure: "resolved on-chain from Pyth by the Canopy program; a keeper only triggers the transaction". |
| **C** (fork) | Not viable: deployed source unavailable. Off the table. |

**Decision:** T1 uses **A**. B stays as the documented fallback. Build note: new devnet deploys must be **SBPF v3** (SIMD-0500 active on devnet) — build with `cargo-build-sbf --arch v3 --tools-version v1.54` (S4 §2). Builds/deploys run on the human's VPS (approved).

## D5. Market opening price — DEFAULT IN USE: 5000 bps (50%), pending human sign-off

- `initialize_market` takes `initial_price_bps`. **Open question for the human:** which probability to open each cover market at (e.g., a stated model estimate, or 50% for the near-spot demo market). The opening price is visible in the UI.

## D6. Demo market timing

- Market duration must exceed 300 s (older source; Sprint 20 accepted 330 s). Demo uses ~330–360 s expiry, strike near spot.

## D7. Price source (S2) — PROVISIONAL

- Read Pyth **sponsored push-feed accounts on devnet** (shard 0), keyless: SOL/USD, BTC/USD, XAU/USD, EUR/USD. Verified fresh and Full (S2 §4).
- **Oil:** no devnet push account. Options for the human: (a) get a Pyth API key → we post Brent (24/7 index) updates ourselves; (b) drop oil from LIVE scope, keep the fuel story with an oil market labelled ROADMAP. Undecided.
- Read inside a transaction **proven in S4** (`read_price`, sig `5iiH8bcT…`; `pyth-solana-receiver-sdk` 2.0.0, SOL/USD push account).

## D8. Resolution rule wording — IMPLEMENTED AS DRAFTED (programs/canopy_cover/src/rule.rs), pending human sign-off; equality pays NO

Push accounts keep only the latest update, so "first update after expiry" is unprovable. Proposed: resolve tx reads the feed account; accept only if `expiry ≤ publish_time ≤ expiry + window`, verification Full, `conf/price ≤ max_conf_ratio`; else UNRESOLVED and escalate. Keeper calls resolve immediately after expiry. 24/7 feeds (SOL, BTC) preferred for short demo markets; XAU and EUR/USD only resolve inside their trading hours.

## D9. Phoenix (S3)

- Read-only via public HTTP `https://perp-api.phoenix.trade` (routes from `@ellipsis-labs/rise` source; SDK not installed). Mainnet data, labelled **LIVE (mainnet data, read-only)**.
- Protected Perps reads the user's Phoenix position by wallet address; falls back to user-entered position (labelled SIMULATED) when none exists.
- Geo gate list = Phoenix terms §2.2 (S3 §4). Country header blocks US, CA, GB, CU, IR, KP, SY, RU, BY. **Occupied Ukrainian regions:** country-level header can't isolate them — proposal: block on region header if the host provides one (verify in deployment docs), else block all of UA for position-opening flows. Needs human decision. Applies only to position-opening flows (T5), which are gated by Phoenix whitelist anyway.

## D10. Pools (S4)

- PDA-owned vault buying YES via CPI (`mint_pair` + `swap_yes_no`) and claiming via CPI proven on devnet (S4 §4). Non-zero PDA payout not yet observed (NO won in the spike) → covered by T2 tests.
- **T2 (Mon 18:05 WAT):** non-zero PDA payout observed: vault claimed 92.988333 USDC for YES and paid members 60/40 exactly (`docs/spikes/t2_pool_run.txt`). Threshold rule = strictly greater than `threshold_bps` of total shares; deposits/withdrawals only while IDLE; no admin instruction exists.

## D11. Guard, Lock, Protected Perps (T3)

- **Guard** = `keeper/guard.mjs`, monitor only (no keypair). Subscriptions via Telegram deep link payloads (`p_<FEED>_<L|S>_<liq>_<distBps>`, `m_<coverMarket>`), stored in local SQLite `keeper/data/guard.sqlite` (gitignored; chat id → payload → last state). Prices from devnet Pyth push accounts (Hermes latest needs a key, P8); prices older than 10 min are skipped. Messages only on state change (FAR/NEAR/BREACHED; OPEN/EXPIRING(≤10 min)/EXPIRED/SETTLED/UNRESOLVED).
- **Lock** = hedge calculator (exposure × ratio ÷ Phoenix mark; margin = notional ÷ leverage ≤ market max; open fee = notional × taker fee). Funding not estimated (no rate in public stats). Link-out to Phoenix only; no orders.
- **Protected Perps** reads Phoenix positions by wallet (mainnet, read-only) or takes user entry (SIMULATED). Recommends the OPEN cover on the same feed (long → BELOW, short → ABOVE) with strike closest to the liquidation price; premium = live AMM quote via BuyPanel.
- **Geo gate** on the Phoenix link-out: server `/api/geo` + attestation checkbox. Blocks US, CA, GB, CU, IR, KP, SY, RU, BY and **all of UA** (conservative default for D9 — human may narrow to regions).

## D12. Existing-market discovery (S6)

- S6 FAIL → DFlow discovery and DFlow buy are ROADMAP; World is links only (`https://world.xyz`). World data integration is possible later with an API key (documented API, its own wider restricted-country list — must be geo-blocked if integrated).
- Find protection uses only verified Canopy feeds and markets; it never claims an outside market exists.

## D13. Self-serve markets, exposure sizing, no SIMULATED labels (human: "BUILD WHAT IS LEFT")

- `canopy_cover.create_user_market` (permissionless): same pm-AMM CPI as the admin path, signed by the `cover_authority` PDA; the creator refunds every lamport the PDA spent in the same instruction (verified: PDA delta 0). Fixed rule: window 300 s, max confidence 50 bps, expiry 2 min–30 days ahead, open price 1–99%. The program requires the Pyth `PriceUpdateV2` for `feed_id` and checks its exponent equals `expo`, and requires Canopy test-USDC as collateral. `CoverMarket` layout unchanged; the resolver settles user markets like any other.
- Exposure sizing (Protect): loss at the feared price = exposure × move / spot (user's own numbers). Cost = pm-AMM simulation of the exact buy; we only search the pay amount whose simulated YES output reaches the target. Simulations use a public quote wallet (`quoteWallet` in `config/devnet.json`, holds test-USDC, never signs from the app).
- Market page states who seeded the liquidity, from on-chain data (does Canopy's admin LP account exist for this market?).
- Protected Perps: a typed-in position is labelled "entered by you (not read from Phoenix)", not SIMULATED — it is the user's own real input, not invented data.
- Not built: oil cover (needs a Pyth API key — human), World/DFlow (keys/approval), mainnet (no `APPROVE MAINNET`). Test-USDC faucet (human approved "Yes, add faucet"): `POST /api/faucet` tops a wallet up to 100 test-USDC by **transfer** from a dedicated faucet wallet `4nrqCZ2XmvkUrKrQV6kX8gEWFC6U22HqPMEce4WVfGKu`. Its key (`FAUCET_KEYPAIR`, Vercel secret env + gitignored `app/.env.local`) is neither the mint authority nor the program upgrade authority, so a leak can only drain test-USDC. Limits: top-up to 100 per wallet, 5 requests per IP per hour (in-memory, best effort).

## D14. Description gaps closed (human: "Yes, build them")

- Pools: the settlement keeper also sends `canopy_pool.claim` for any pool HOLDING a position in a settled market. `claim` has no signer (Trade accounts) and pays only into the pool's own vault, so a keeper trigger is safe. Members can still press the button themselves.
- Circles: each OPEN watched market (and a pool's held position) gets a Telegram deep link `m_<coverMarket>` — the payload the Guard keeper already serves (expiry-soon + settled alerts).
- Explore: "Inflation" category, with an honest empty state (no verified Pyth inflation feed; outside venues not listed).
- Known limit: pm-AMM requires market duration > 300 s (`vendor/pm-amm/.../initialize_market.rs:97`, MIN_DURATION_SECS). `create_user_market` allows ≥120 s, so 2–5 min requests fail inside the pm-AMM with InvalidDuration; the app's shortest choice is 10 min.

_S5 passed (Telegram message + browser-signed devnet tx)._
