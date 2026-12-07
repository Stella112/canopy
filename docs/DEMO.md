# Canopy — demo video script (target 3:00)

Live app: https://canopy-six-ochre.vercel.app (devnet). Record in a desktop browser with Phantom or Solflare set to **Devnet**.
Rule for the whole video: say what is **LIVE (devnet)**, **LIVE (mainnet data)**, **SIMULATED** or **ROADMAP** exactly as the screen labels it. Never call test-USDC money, never claim users or volume.

## Pre-flight (15 min before recording)

| Check | How |
|---|---|
| Demo wallet has devnet SOL + test-USDC | Easiest: click **Try demo** in the app (creates and funds a browser wallet). Faucet wallet needs devnet SOL (0.05 per new wallet): `solana balance -k faucet.json -u devnet` on the VPS. |
| Settlement keeper running | VPS: `KEEPER_KEYPAIR=../deployer.json node keeper/resolver.mjs` (log `resolver_*.log`) |
| Guard running | this PC: `node keeper/guard.mjs` (needs `TELEGRAM_BOT_TOKEN`, `APP_URL` in `.env`) |
| Fresh short market for the money shot | VPS, **~1 min before scene 3**: `ADMIN_KEYPAIR=../deployer.json node scripts/admin/create-market.mjs --feed SOL --cmp BELOW --strike-bps 0 --duration 300 --seed 100` → strike = spot, expiry 5 min. Note the `coverMarket` address it prints. |
| Telegram open on phone | chat with @canopysolbot visible |
| Backup | if anything fails on camera, cut to the recorded run in `docs/spikes/t1_demo_run.txt` and say so |

## Shot list

| # | Time | Screen | Say (plain language) |
|---|---|---|---|
| 1 | 0:00–0:20 | Home | "A transport operator in Lagos lives and dies by diesel prices. Canopy lets people buy protection against prices they can't control — fuel, currency, gold, crypto — on Solana." Point at the LIVE / ROADMAP labels. |
| 2 | 0:20–0:40 | **Find** → "Fuel / diesel costs" | "Oil cover isn't on devnet yet — Pyth doesn't publish oil there — so Canopy says so, and offers a hedge in Lock instead." Click Lock → show the WTI hedge sized from live Phoenix data. |
| 3 | 0:40–1:20 | **Explore** → the new 5-minute SOL market → **Buy** 10 test-USDC | "Strike is the current price, expiry in five minutes — so whichever way SOL moves, one side pays." Show the quote, sign, show **Quoted X · received X** and the transaction link. Read the resolution rule box aloud (first valid Pyth price after expiry, confidence limit, else UNRESOLVED). |
| 4 | 1:20–1:45 | **Guard** → "Alert me" on that market → Telegram Start | "Guard watches; it never trades." Show the confirmation message in Telegram. |
| 5 | 1:45–2:10 | **Pools** → the Lagos Transport Co-op pool / Circle link | "A co-op funds one vault no admin can touch. Members vote with their shares; payouts go back to the vault and everyone withdraws pro-rata." Show the 60/40 withdrawals from `docs/spikes/t2_pool_run.txt` (README table). Open the Circle link on a phone. |
| 6 | 2:10–2:40 | Back to the market after expiry | Telegram buzzes ("expired", then "settled"). Market shows **Settled from Pyth**. Click **Claim** → balance goes up. "The Canopy program read the Pyth price inside the settlement transaction — no one picked the price." |
| 7 | 2:40–3:00 | **Perps** → enter liquidation 55 | "For traders: your position, the cover that matches your liquidation price with a live quote, and an alert — one screen." Hover the **payoff chart**: "dashed is the position alone, green is with cover — cover lifts the result below the strike and costs the premium above it. It pays at expiry; it doesn't stop a liquidation before then." End on the disclosure box and the GitHub link. |
| (opt.) | +0:20 | **Protect** → Smart Cover ladder | Click **Try demo** first if no wallet. "Three strikes, one approval: a small drop pays the first rung, a bigger drop pays more." Show the payout table and the three transaction links. |

## If time is short
Cut scene 2 and scene 7 to five seconds each. Scenes 3, 4 and 6 are the money shot and must stay.

## After recording
- Paste the new transaction signatures (buy, resolve, claim) into STATUS.md.
- Upload the video, add the link to the submission.
