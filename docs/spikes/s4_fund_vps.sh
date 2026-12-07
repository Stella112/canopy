#!/usr/bin/env bash
# Fund the VPS-generated devnet deployer from our devnet wallet (DEVNET ONLY; no keys leave either machine).
set -u
K=/root/.config/solana/canopy-devnet.json
TO=8VBN39V6ytLC3z6YBu5s5GyqRP3oxULSY7uBKyAQigYg
echo "solana version: $(solana --version)"
solana rent 221384 --url devnet
solana transfer $TO 2 --allow-unfunded-recipient --url devnet --keypair $K 2>&1 | tail -2
echo "our balance: $(solana balance --url devnet --keypair $K)"
echo "deployer balance: $(solana balance $TO --url devnet)"
