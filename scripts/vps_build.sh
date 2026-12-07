#!/usr/bin/env bash
# Runs ON THE VPS in /root/canopy-deploy/ws: unit tests (native) + SBPF v3 build of all programs.
# Devnet requires SBPF v3 for new deploys (SIMD-0500; docs/spikes/S4.md §2).
export PATH=$HOME/.cargo/bin:/root/.local/share/solana/install/active_release/bin:$PATH
cd /root/canopy-deploy/ws
PROGS=${PROGS:-canopy_cover}
for p in $PROGS; do
  echo "== cargo test -p $p --lib"
  nice -n 19 cargo test -p $p --lib -j 1 2>&1 | grep -E "^test |test result|error|warning: unused" | head -60
  echo "test_exit=${PIPESTATUS[0]}"
  echo "== cargo-build-sbf --arch v3 --tools-version v1.54 ($p)"
  nice -n 19 cargo-build-sbf --arch v3 --tools-version v1.54 --jobs 1 --manifest-path programs/$p/Cargo.toml 2>&1 | grep -vE "^\+ |Downloading|Downloaded|^\s+Compiling" | tail -25
  echo "build_exit=${PIPESTATUS[0]}"
  SO=target/deploy/$p.so
  [ -f $SO ] && printf "built %s e_flags=0x%s size=%s\n" $p "$(od -An -tx4 -j48 -N4 $SO | tr -d ' ')" "$(stat -c%s $SO)"
done
echo BUILD_DONE
