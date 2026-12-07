#!/usr/bin/env bash
# Reclaim failed-deploy buffer, rebuild for SBPFv1 (active on devnet per s4/devnet_sbpf_features.txt), redeploy.
set -u
K=/root/.config/solana/canopy-devnet.json; P=/root/.config/solana/canopy-spike-program.json
solana program close --buffers --url devnet --keypair $K 2>&1 | tail -3
echo "balance: $(solana balance --url devnet --keypair $K)"
cd /root/canopy-build/s4
cargo build-sbf --tools-version v1.52 --arch v1 --manifest-path programs/canopy_spike/Cargo.toml 2>&1 | grep -vE "^\+ |^info: " | tail -5
SO=target/deploy/canopy_spike.so
printf "built e_machine=0x%s e_flags=0x%s size=%s\n" "$(od -An -tx2 -j18 -N2 $SO | tr -d ' ')" "$(od -An -tx4 -j48 -N4 $SO | tr -d ' ')" "$(stat -c%s $SO)"
solana program deploy $SO --program-id $P --keypair $K --url devnet 2>&1 | tail -4
echo "balance after: $(solana balance --url devnet --keypair $K)"
solana program show $(solana-keygen pubkey $P) --url devnet --keypair $K 2>&1
