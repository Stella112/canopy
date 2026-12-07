#!/usr/bin/env bash
# S4: read declare_program! implementation (anchor 1.0.2) to learn where it loads the IDL from
R=$(ls -d ~/.cargo/registry/src/*/ | head -1)
D=$(ls -d $R/anchor-attribute-program-1.0.2)
sed -n 60,90p $D/src/lib.rs
echo ==== idl path resolution
grep -rn "idls\|CARGO_MANIFEST_DIR\|\.json" $D/src/declare_program/*.rs | head -20
