#!/usr/bin/env bash
# S0 environment check — run inside WSL2: bash docs/spikes/s0_env.sh
for c in "solana --version" "anchor --version" "avm --version" "rustc --version" "cargo --version" "node --version" "npm --version" "pnpm --version" "yarn --version" "git --version"; do
  echo "\$ $c"
  $c 2>&1 | head -3
done
echo
echo "--- system ---"
uname -srm
grep PRETTY_NAME /etc/os-release
echo "--- solana install dirs ---"
ls -d ~/.local/share/solana/install/active_release/bin 2>&1
ls -d ~/.avm 2>&1
ls ~/.config/solana 2>&1
