#!/usr/bin/env bash
# S4 build — WSL-native copy, cargo build-sbf with the platform-tools already cached (no new downloads intended).
set -u
SRC="/mnt/c/canopy solana/docs/spikes/s4"; DST=/root/canopy-build/s4
mkdir -p "$DST" && (cd "$SRC" && tar --exclude=target -cf - .) | (cd "$DST" && tar -xf -)
cd "$DST"
echo "\$ ls ~/.cache/solana"; ls ~/.cache/solana
echo "\$ cargo build-sbf --tools-version v1.52 --manifest-path programs/canopy_spike/Cargo.toml"
time cargo build-sbf --tools-version v1.52 --manifest-path programs/canopy_spike/Cargo.toml 2>&1 | grep -vE "^\+ |^info: " | tail -60
echo "exit=${PIPESTATUS[0]}"
ls -la target/deploy 2>&1
