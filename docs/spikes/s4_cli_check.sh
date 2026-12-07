#!/usr/bin/env bash
D=~/.local/share/solana/install
ls -la --time-style=+%F_%H:%M $D | head; echo; ls -la --time-style=+%F_%H:%M $D/releases 2>&1 | head
readlink -f $D/active_release
