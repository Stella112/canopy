#!/usr/bin/env bash
# Throwaway S4 program keypair — outside the repo, never printed.
K=/root/.config/solana/canopy-spike-program.json
[ -e "$K" ] || solana-keygen new --silent --no-bip39-passphrase -o "$K" >/dev/null 2>&1
chmod 600 "$K"; solana-keygen pubkey "$K"
