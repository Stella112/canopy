#!/usr/bin/env bash
K=/root/.config/solana/canopy-devnet.json
solana program close --buffers --url devnet --keypair $K 2>&1 | tail -2
echo "balance: $(solana balance --url devnet --keypair $K)"
solana --version
