#!/usr/bin/env bash
R=$(ls -d ~/.cargo/registry/src/*/ | head -1)
grep -n "pub fn new(\|pub fn new_with_signer\|pub program_id" $R/anchor-lang-1.2.2/src/context.rs
grep -rn "CpiReturnData" $R/anchor-lang-1.2.2/src/lib.rs | head -3
