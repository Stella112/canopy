#!/usr/bin/env bash
# S4 deploy throwaway program to DEVNET only.
set -u
K=/root/.config/solana/canopy-devnet.json
P=/root/.config/solana/canopy-spike-program.json
SO=/root/canopy-build/s4/target/deploy/canopy_spike.so
echo "\$ solana rent \$(stat -c%s $SO) (program data, excludes header)"; solana rent $(stat -c%s $SO) --url devnet
echo "balance before: $(solana balance --url devnet --keypair $K)"
DO_DEPLOY=${DO_DEPLOY:-1}
if [ "$DO_DEPLOY" = 1 ]; then
  solana program deploy $SO --program-id $P --keypair $K --url devnet 2>&1 | tail -3
  echo "balance after: $(solana balance --url devnet --keypair $K)"
  solana program show $(solana-keygen pubkey $P) --url devnet --keypair $K
fi
