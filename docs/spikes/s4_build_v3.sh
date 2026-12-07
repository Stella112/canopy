#!/usr/bin/env bash
# S4 rebuild targeting SBPF v3 (devnet has SIMD-0500 active: v0/v1/v2 deploys disabled).
# Uses the already-installed 4.1.2 release's cargo-build-sbf (default platform-tools v1.54, fetched to ~/.cache/solana).
set -u
R=/root/.local/share/solana/install/releases/4.1.2/solana-release/bin
SRC="/mnt/c/canopy solana/docs/spikes/s4"; DST=/root/canopy-build/s4
(cd "$SRC" && tar --exclude=target -cf - .) | (cd "$DST" && tar -xf -)
cd "$DST"
echo "\$ $R/cargo-build-sbf --arch v3 --manifest-path programs/canopy_spike/Cargo.toml"
$R/cargo-build-sbf --arch v3 --manifest-path programs/canopy_spike/Cargo.toml 2>&1 | grep -vE "^\+ |^info: |Downloading|Downloaded" | tail -25
echo "exit=${PIPESTATUS[0]}"
SO=target/deploy/canopy_spike.so
printf "built e_machine=0x%s e_flags=0x%s size=%s sha256=%s\n" "$(od -An -tx2 -j18 -N2 $SO | tr -d ' ')" "$(od -An -tx4 -j48 -N4 $SO | tr -d ' ')" "$(stat -c%s $SO)" "$(sha256sum $SO | cut -c1-16)"
cp $SO "/mnt/c/Users/Admin/AppData/Local/Temp/claude/s/645986253264/scratchpad/canopy_spike.so"
