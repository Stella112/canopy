#!/usr/bin/env bash
# S2: confirm Pyth Solana programs (IDs from @pythnetwork/pyth-solana-receiver@0.17.0 dist/cjs/address.cjs:46-48) exist on devnet
for p in rec5EKMGg6MxZYaMdyBfgwp4d5rB9T1VQH5pJv5LtFJ pythWSnswVUd12oZpeFP8e9CVaEqJg25g1Vtc2biRsT HDwcJBJXjL9FpJ7UBsYBtaDjsBUhuLCUYoz3zr8SWWaQ; do
  echo "== $p"
  solana account "$p" --url devnet --keypair /root/.config/solana/canopy-devnet.json 2>&1 | grep -E 'Owner|Executable|Error'
done
