#!/usr/bin/env bash
R=$(ls -d ~/.cargo/registry/src/*/ | head -1)
D=$R/anchor-attribute-program-1.0.2/src/declare_program
sed -n 30,50p $D/mod.rs
ls $D $D/mods
echo "==== cpi gen"
grep -n "pub fn\|CpiContext\|quote!" $D/mods/cpi.rs | head -30
echo "==== CpiContext in anchor-lang 1.0.2"
L=$R/anchor-lang-1.0.2/src
grep -n "pub fn new\|pub fn new_with_signer\|pub struct CpiContext\|pub program" $L/context.rs | head
echo "==== pyth crate present?"
ls -d $R/pyth-solana-receiver-sdk-* 2>&1
