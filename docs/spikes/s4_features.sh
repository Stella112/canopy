#!/usr/bin/env bash
solana feature status --url devnet --keypair /root/.config/solana/canopy-devnet.json --display-all 2>&1 > /tmp/feat.txt
wc -l /tmp/feat.txt
grep -iE "sbpf|deploy|elf|loader|syscall" /tmp/feat.txt | cut -c1-220
