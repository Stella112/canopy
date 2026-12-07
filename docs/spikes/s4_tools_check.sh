#!/usr/bin/env bash
ls ~/.cache/solana
for d in ~/.cache/solana/*/platform-tools/rust/lib/rustlib; do echo "$d: $(ls $d | tr '\n' ' ')"; done
R=/root/.local/share/solana/install/releases/4.1.2/solana-release/bin
ls $R | grep -i sbf
$R/cargo-build-sbf --version
$R/cargo-build-sbf --help | grep -A4 -E "tools-version|--arch"
