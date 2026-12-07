#!/usr/bin/env bash
for f in /root/canopy-build/s4/target/deploy/canopy_spike.so /tmp/pm_deployed.so; do
  printf "%s e_machine=0x%s e_flags=0x%s class=%s\n" "$f" "$(od -An -tx2 -j18 -N2 "$f" | tr -d ' ')" "$(od -An -tx4 -j48 -N4 "$f" | tr -d ' ')" "$(od -An -tx1 -j4 -N1 "$f" | tr -d ' ')"
done
readelf -h /root/canopy-build/s4/target/deploy/canopy_spike.so 2>/dev/null | grep -E "Machine|Flags" || true
readelf -h /tmp/pm_deployed.so 2>/dev/null | grep -E "Machine|Flags" || true
ls -la ~/.local/share/solana/install/active_release/bin/platform-tools-sdk 2>/dev/null | head -3
rustup toolchain list
