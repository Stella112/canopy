#!/usr/bin/env bash
R=$(ls -d ~/.cargo/registry/src/*/ | head -1); P=$R/pyth-solana-receiver-sdk-2.0.0
sed -n 15,26p $P/src/lib.rs; grep -n "\[features\]" -A8 $P/Cargo.toml
sed -n 44,58p $P/src/price_update.rs; sed -n 175,200p $P/src/price_update.rs; sed -n 265,304p $P/src/price_update.rs
