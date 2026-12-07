#!/usr/bin/env bash
# S1 build — run inside WSL2 login shell: bash -l docs/spikes/s1_build.sh
# Copies vendor/pm-amm to a WSL-native dir (fast FS) and runs the repo's own build command.
set -u
SRC="/mnt/c/canopy solana/vendor/pm-amm"
DST=/root/canopy-build/pm-amm
mkdir -p /root/canopy-build
rm -rf "$DST" && mkdir -p "$DST" && (cd "$SRC" && tar --exclude=node_modules --exclude=target --exclude=.git -cf - .) | (cd "$DST" && tar -xf -)
cd "$DST/anchor"
# Toolchain override (build copy only): anchor-cli 1.0.1 not installed; 1.0.2 is. Recorded in S1.md.
sed -i "s/^anchor_version = \"1.0.1\"/anchor_version = \"1.0.2\"/" Anchor.toml
grep anchor_version Anchor.toml
echo "\$ anchor --version"; anchor --version 2>&1 | tail -1

echo "(anchor 1.0.2 injects its own --tools-version v1.58 [not installed], clashing with the repo pin; calling the underlying cargo build-sbf directly)"
echo "$ cargo build-sbf --tools-version v1.52 --manifest-path programs/pm_amm/Cargo.toml"
time cargo build-sbf --tools-version v1.52 --manifest-path programs/pm_amm/Cargo.toml 2>&1 | tail -25
echo "exit=${PIPESTATUS[0]}"
ls -la target/deploy/ 2>&1
