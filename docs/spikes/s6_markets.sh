#!/usr/bin/env bash
# S6 — existing prediction markets (DFlow, World). Read-only probes; no keys used.
set -u
echo "== DFlow docs index (pond.dflow.net/llms.txt): prediction-market pages?"
curl -sL https://pond.dflow.net/llms.txt | grep -i -c -E "prediction|kalshi|metadata api" || true
echo "== DFlow docs endpoints page (Trading API only):"
curl -sL https://pond.dflow.net/get-started/endpoints.md | grep -E "^\| (Trading|Equities)"
echo "== DFlow Metadata API hosts from CLAUDE.md §5 [R]:"
for h in dev-prediction-markets-api.dflow.net prediction-markets-api.dflow.net; do
  printf "%s  " "$h"; curl -s -m 15 -o /dev/null -w "HTTP %{http_code}\n" "https://$h/api/v1/series?category=Economics" || echo "(no response)"
done
nslookup dev-prediction-markets-api.dflow.net 2>&1 | tail -2
echo "== World docs (docs.world.xyz/llms.txt): API pages"
curl -sL https://docs.world.xyz/llms.txt | grep -E "Endpoints|API keys|Discover Markets|Restricted Countries"
echo "== World endpoints page:"
curl -sL https://docs.world.xyz/api-access/endpoints.md | grep -E "x-api-key|Metadata API|Order API \|"
echo "== World API without a key:"
curl -s -m 20 -o /dev/null -w "events HTTP %{http_code}\n" "https://api.world.xyz/api/v1/events?withNestedMarkets=true&status=active&limit=2"
echo "== World API key process:"
curl -sL https://docs.world.xyz/api-access/api-keys.md | grep -i "2-5 days"
