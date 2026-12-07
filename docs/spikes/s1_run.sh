#!/usr/bin/env bash
# S1 devnet lifecycle run — inside WSL2: bash -l docs/spikes/s1_run.sh
# RPC: public devnet endpoint (same as vendor/pm-amm/app/src/lib/constants.ts:21).
set -u
B=/root/.config/solana/canopy-buyer.json
[ -e "$B" ] || solana-keygen new --silent --no-bip39-passphrase -o "$B" >/dev/null 2>&1
chmod 600 "$B"
cd "/mnt/c/canopy solana"
RPC_URL=https://api.devnet.solana.com \
LP_KEYPAIR=/root/.config/solana/canopy-devnet.json \
BUYER_KEYPAIR="$B" \
node scripts/spikes/s1_lifecycle_v2.mjs
