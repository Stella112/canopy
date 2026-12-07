#!/usr/bin/env bash
# Fund VPS deployer from our original WSL devnet wallet (DEVNET ONLY).
K=/root/.config/solana/canopy-devnet.json
TO=8VBN39V6ytLC3z6YBu5s5GyqRP3oxULSY7uBKyAQigYg
echo "our balance before: $(solana balance --url devnet --keypair $K)"
solana transfer $TO 2.2 --allow-unfunded-recipient --url devnet --keypair $K 2>&1 | grep -E "Signature|Error"
echo "our balance after: $(solana balance --url devnet --keypair $K)"
echo "deployer: $(solana balance $TO --url devnet)"
