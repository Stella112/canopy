#!/usr/bin/env bash
cargo build-sbf --help 2>&1 | grep -iA3 "arch\|sbpf" | head -20
echo "=== ELF e_flags (sbpf version) of our build vs pm_amm older-source build"
for f in /root/canopy-build/s4/target/deploy/canopy_spike.so /root/canopy-build/pm-amm/anchor/target/deploy/pm_amm.so; do
  printf "%s e_flags=0x%s\n" "$f" "$(od -An -tx4 -j48 -N4 "$f" | tr -d ' ')"
done
echo "=== deployed pm_amm program data e_flags"
solana program dump 8V872cTKfH1gC5zBvQhrQN2DXSmRNokPPjPsBE46MZNj /tmp/pm_deployed.so --url devnet >/dev/null 2>&1 && printf "deployed e_flags=0x%s\n" "$(od -An -tx4 -j48 -N4 /tmp/pm_deployed.so | tr -d ' ')"
echo "=== leftover buffers"
solana program show --buffers --url devnet --keypair /root/.config/solana/canopy-devnet.json
