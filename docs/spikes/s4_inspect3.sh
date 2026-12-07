#!/usr/bin/env bash
R=$(ls -d ~/.cargo/registry/src/*/ | head -1)
P=$R/pyth-solana-receiver-sdk-2.0.0
cat $P/Cargo.toml | sed -n '/\[dependencies/,$p' | head -30
ls $P/src
grep -n "pub fn\|pub struct\|pub enum\|impl \|pub const\|declare_id\|pub mod\|pub use" $P/src/lib.rs $P/src/price_update.rs | head -50
