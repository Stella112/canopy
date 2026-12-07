#!/usr/bin/env bash
# S0 devnet wallet — run inside WSL2: bash docs/spikes/s0_wallet.sh
# Keypair lives OUTSIDE the repo. Seed phrase is never printed (--silent).
K=/root/.config/solana/canopy-devnet.json
if [ -e "$K" ]; then echo "keypair exists, not overwriting"; else
  solana-keygen new --silent --no-bip39-passphrase -o "$K" >/dev/null 2>&1 && echo "created $K"; fi
chmod 600 "$K"
echo "pubkey: $(solana-keygen pubkey "$K")"
echo "\$ solana airdrop 2 --url devnet"
solana airdrop 2 --url devnet --keypair "$K" 2>&1
echo "\$ solana balance --url devnet"
solana balance --url devnet --keypair "$K" 2>&1
