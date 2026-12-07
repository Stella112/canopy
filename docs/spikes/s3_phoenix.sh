#!/usr/bin/env bash
# S3: Phoenix perps read-only via public HTTP routes (paths from @ellipsis-labs/rise@0.13.0 src/api/*/client.ts;
# default apiUrl per its README:221-222). No auth, no signing, no transactions.
API=https://perp-api.phoenix.trade
W=H9WZcEbF6VYXoRjaFpMRbCiPcssTM3kiEj5TjFxp9MrX   # Canopy devnet wallet (public key only)
hit() { echo; echo "### GET $1"; curl -s -m 20 -w '\n[HTTP %{http_code}]\n' -H 'User-Agent: canopy-spike' "$API$1" | head -c "${2:-3000}"; echo; }
hit /v1/view/exchange/status
hit /v1/view/exchange/markets 60000
hit /v1/market/SOL/stats
hit /v1/funding/overview 4000
hit /v1/market/next-commodity-market-transition
hit /v1/trader/state/$W
hit /v1/invite/check/$W
hit /v1/view/trader-capabilities
