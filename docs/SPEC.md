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

## D4. Settlement path — PROVISIONAL

| Path | Status |
|---|---|
| **B** (keeper reads Pyth, wallet authority signs `resolve_market`) | **Proven mechanically in S1** (wallet authority resolved; sig `2jonEoCB…`). Needs the Pyth read (S2). Disclosure: "oracle-driven, keeper-resolved". |
| **A** (`canopy_cover` PDA is market authority; resolves on-chain from `PriceUpdateV2` via CPI) | **Plausible, not proven.** Needs: CPI `initialize_market` with a system-owned PDA as authority+payer, then CPI `resolve_market` signed by that PDA, within 1.4M CU. Will be attempted together with S4 (same CPI work), time-boxed 45 min. |
| **C** (fork) | Not viable: deployed source unavailable. Off the table. |

**Plan:** attempt A in S4. If A's CPI proof passes → T1 uses A. If not → T1 uses B with disclosure, and I report it.

## D5. Market opening price

- `initialize_market` takes `initial_price_bps`. **Open question for the human:** which probability to open each cover market at (e.g., a stated model estimate, or 50% for the near-spot demo market). The opening price is visible in the UI.

## D6. Demo market timing

- Market duration must exceed 300 s (older source; Sprint 20 accepted 330 s). Demo uses ~330–360 s expiry, strike near spot.

## D7. Price source (S2) — PROVISIONAL

- Read Pyth **sponsored push-feed accounts on devnet** (shard 0), keyless: SOL/USD, BTC/USD, XAU/USD, EUR/USD. Verified fresh and Full (S2 §4).
- **Oil:** no devnet push account. Options for the human: (a) get a Pyth API key → we post Brent (24/7 index) updates ourselves; (b) drop oil from LIVE scope, keep the fuel story with an oil market labelled ROADMAP. Undecided.
- "Read inside a transaction" not yet proven → done in the combined on-chain spike (Path A + S4), using `pyth-solana-receiver-sdk` 2.0.0.

## D8. Resolution rule wording — NEEDS HUMAN SIGN-OFF

Push accounts keep only the latest update, so "first update after expiry" is unprovable. Proposed: resolve tx reads the feed account; accept only if `expiry ≤ publish_time ≤ expiry + window`, verification Full, `conf/price ≤ max_conf_ratio`; else UNRESOLVED and escalate. Keeper calls resolve immediately after expiry. 24/7 feeds (SOL, BTC) preferred for short demo markets; XAU and EUR/USD only resolve inside their trading hours.

## D9. Phoenix (S3)

- Read-only via public HTTP `https://perp-api.phoenix.trade` (routes from `@ellipsis-labs/rise` source; SDK not installed). Mainnet data, labelled **LIVE (mainnet data, read-only)**.
- Protected Perps reads the user's Phoenix position by wallet address; falls back to user-entered position (labelled SIMULATED) when none exists.
- Geo gate list = Phoenix terms §2.2 (S3 §4). Country header blocks US, CA, GB, CU, IR, KP, SY, RU, BY. **Occupied Ukrainian regions:** country-level header can't isolate them — proposal: block on region header if the host provides one (verify in deployment docs), else block all of UA for position-opening flows. Needs human decision. Applies only to position-opening flows (T5), which are gated by Phoenix whitelist anyway.

_Pending: S4 + Path A + in-tx Pyth read (one throwaway program), S5 (Telegram, wallet)._
