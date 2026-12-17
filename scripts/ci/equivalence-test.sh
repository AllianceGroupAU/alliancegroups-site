#!/usr/bin/env bash
# Proves the repo-served build behaves exactly like the Worker serving KV today.
#   A = deployed Worker code (kv-snapshot/worker/worker.js) with a local KV copy of kv-snapshot/site
#   B = deploy/site-worker.js with the same files as static assets (wrangler.site.jsonc)
# Runs locally only. Nothing is sent to Cloudflare.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
WRANGLER="${WRANGLER:-npx --yes wrangler@4}"
TMP="$(mktemp -d)"
trap 'pkill -P $$ 2>/dev/null || true; kill $(jobs -p) 2>/dev/null || true; rm -rf "$TMP"' EXIT

cat > "$TMP/wrangler.jsonc" <<JSON
{ "name": "equivalence-original", "main": "$ROOT/kv-snapshot/worker/worker.js", "compatibility_date": "2026-09-26",
  "kv_namespaces": [{ "binding": "SITE", "id": "00000000000000000000000000000000" }] }
JSON

python3 -I - "$ROOT" "$TMP" <<'PY'
import base64, json, sys
root, tmp = sys.argv[1:3]
manifest = json.load(open(f"{root}/kv-snapshot/manifest.json"))
items = [{"key": k, "value": base64.b64encode(open(f"{root}/kv-snapshot/site{k}", "rb").read()).decode(), "base64": True}
         for k in manifest if not k.startswith("backup:")]
json.dump(items, open(f"{tmp}/bulk.json", "w"))
print(f"seeded {len(items)} live keys")
PY

(cd "$TMP" && $WRANGLER kv bulk put bulk.json --binding SITE --local --persist-to "$TMP/state" -c wrangler.jsonc >/dev/null)
(cd "$TMP" && exec $WRANGLER dev -c wrangler.jsonc --local --persist-to "$TMP/state" --port 8801 --inspector-port 9331 >"$TMP/a.log" 2>&1) &
(cd "$ROOT" && exec $WRANGLER dev -c wrangler.site.jsonc --local --port 8802 --inspector-port 9332 >"$TMP/b.log" 2>&1) &
for port in 8801 8802; do
  for i in $(seq 1 60); do curl -s -o /dev/null "http://localhost:$port/" && break; sleep 1; done
done
python3 -I "$ROOT/scripts/ci/compare_served.py" "$ROOT/kv-snapshot/manifest.json" 8801 8802
