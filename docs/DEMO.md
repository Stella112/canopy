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
| 1 | 0:00–0:15 | Home | "Canopy: predict the world, protect what matters. Canopy's own markets settle on-chain from evidence; real-money markets from elsewhere are shown read-only." Point at NATIVE vs EXTERNAL badges and "Devnet · seeded demo liquidity". |
| 2 | 0:15–0:45 | **Short SOL market** (created in pre-flight) → **Buy** 10 test-USDC | "Strike is the current price, expiry in five minutes, so whichever way SOL moves, one side pays." Show **Quoted X · received X** and the transaction link. Read the rule box: first valid Pyth price after expiry, else UNRESOLVED. |
| 3 | 0:45–1:20 | **Economy** → short demo UK CPI market | "Canopy Economy: markets on official statistics. The ONS published 3.6%." Buy YES, wait for close, then on the VPS run the attest command (pre-flight). The page flips to **YES won · Published figure 3.6% vs 3.5%** with the evidence link. Click **Claim**. Say the trust assumption: "our attester submits the figure; the program picks the side; there's no dispute window yet." |
| 4 | 1:20–1:45 | **Perps** → Gold → Protected Perps | "Phoenix perps, read-only: mark, leverage, funding. Which Canopy markets could offset part of a loss, and the payoff with and without cover. Trading happens on Phoenix." Show the geo gate. |
| 5 | 1:45–2:05 | **Local** → Nigeria → United Kingdom | "Eight countries: your own fuel or spending numbers, the official sources, and the country's markets, or 'no market yet · request it'." Show the UK CPI market listed. |
| 6 | 2:05–2:30 | **Together** → Circle link on a phone → Opinions | "Share a market, start a Circle, pool money in a vault no admin can move, or just say what you think for free. Opinions are kept apart from prices and volume." Tap "I think YES". |
| 7 | 2:30–2:50 | Back to the SOL market after expiry | "Settled from Pyth inside the transaction; nobody picked the price." Click **Claim**. (Telegram Guard alert buzzes, if running.) |
| 8 | 2:50–3:00 | Terminal: `node mcp/demo-client.mjs` (or Claude with the Canopy MCP) | "Developers and AI agents read all of it through the Canopy SDK and MCP server, including checking a settlement's evidence." End on the disclosures and the GitHub link. |

Pre-flight additions for scene 3 (VPS, ~8 min before):
```
CLOSE=$(date -u -d "+6 min" +%Y-%m-%dT%H:%M:%SZ); DL=$(date -u -d "+2 days" +%Y-%m-%dT%H:%M:%SZ)
ADMIN_KEYPAIR=../deployer.json node scripts/admin/economy.mjs create --country GB --indicator "CPI 12-month rate" --period 2026-10 --cmp ABOVE --threshold 3.5 --decimals 1 --source https://www.ons.gov.uk/economy/inflationandpriceindices --close $CLOSE --deadline $DL --seed 100 --label "DEMO UK CPI Oct > 3.5%"
# after close:
ADMIN_KEYPAIR=../deployer.json node scripts/admin/economy.mjs attest --market <pmMarket> --value 3.6 --decimals 1 --evidence https://www.ons.gov.uk/economy/inflationandpriceindices
```
Use the nav **"Try with a demo wallet"** button (it adds devnet SOL as well as test-USDC); the market page's "Get test-USDC" button adds no SOL.

## If time is short
Cut scenes 4, 5 and 8 to five seconds each. Scenes 2, 3 and 7 (buy → settle → claim, price and official data) must stay.

## After recording
- Paste the new transaction signatures (buy, resolve, claim) into STATUS.md.
- Upload the video, add the link to the submission.
