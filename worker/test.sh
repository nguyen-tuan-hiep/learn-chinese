#!/usr/bin/env bash
# Checks the sync Worker end to end. Run `npm run dev` first; URL defaults to the local dev server.
set -euo pipefail
URL="${1:-http://localhost:8787}/sync"
KEY=$(head -c 400 /dev/urandom | LC_ALL=C tr -dc 'A-Z2-7' | cut -c1-32)
post() { curl -s -w '\n%{http_code}' -X POST "$URL" -H "Authorization: Bearer $1" -H 'Content-Type: application/json' -d "$2"; }
ok() { echo "ok  $1"; }
fail() { echo "FAIL $1: $2"; exit 1; }
body() { printf '%s' "$1" | sed '$d'; }
code() { printf '%s' "$1" | tail -n1; }

r=$(post "$KEY" '{"since":0,"device":"A","changes":[{"kind":"card","id":"flash:1","data":{"due":"x"},"updatedAt":100},{"kind":"day","id":"2026-11-29@A","data":{"seconds":60},"updatedAt":100}]}')
[ "$(code "$r")" = 200 ] || fail push "$r"
[ "$(body "$r" | jq '.changes | length')" = 0 ] || fail "own writes hidden" "$r"
CUR=$(body "$r" | jq .cursor); [ "$CUR" -ge 2 ] || fail cursor "$r"; ok "push, own writes hidden, cursor advances"

r=$(post "$KEY" '{"since":0,"device":"B","changes":[]}')
[ "$(body "$r" | jq '.changes | length')" = 2 ] || fail pull "$r"
[ "$(body "$r" | jq -r '.changes[0].data.due')" = x ] || fail "pull data" "$r"; ok "other device pulls both"

post "$KEY" '{"since":0,"device":"B","changes":[{"kind":"card","id":"flash:1","data":{"due":"old"},"updatedAt":50}]}' >/dev/null
r=$(post "$KEY" '{"since":0,"device":"C","changes":[]}')
[ "$(body "$r" | jq -r '.changes[] | select(.id=="flash:1") | .data.due')" = x ] || fail "older loses" "$r"; ok "older write loses"

r=$(post "$KEY" "{\"since\":$CUR,\"device\":\"B\",\"changes\":[{\"kind\":\"card\",\"id\":\"flash:1\",\"data\":null,\"updatedAt\":200,\"deleted\":true}]}")
r=$(post "$KEY" "{\"since\":$CUR,\"device\":\"A\",\"changes\":[]}")
[ "$(body "$r" | jq -r '.changes[0].deleted')" = true ] || fail tombstone "$r"
[ "$(body "$r" | jq '.changes | length')" = 1 ] || fail "only newer since cursor" "$r"; ok "newer tombstone wins, pull since cursor"

OTHER=$(head -c 400 /dev/urandom | LC_ALL=C tr -dc 'A-Z2-7' | cut -c1-32)
r=$(post "$OTHER" '{"since":0,"device":"A","changes":[]}')
[ "$(body "$r" | jq '.changes | length')" = 0 ] || fail "spaces isolated" "$r"; ok "another key sees nothing"

[ "$(code "$(post bad '{"since":0,"device":"A"}')")" = 401 ] || fail 401 bad; ok "bad key 401"
[ "$(code "$(post "$KEY" '{"since":0,"device":"A","changes":[{"kind":"evil","id":"x","updatedAt":1}]}')")" = 400 ] || fail kind 400; ok "unknown kind 400"
BIG=$(head -c 9000 </dev/zero | tr '\0' a)
r=$(post "$KEY" "{\"since\":0,\"device\":\"A\",\"changes\":[{\"kind\":\"card\",\"id\":\"x\",\"data\":\"$BIG\",\"updatedAt\":1}]}")
[ "$(code "$r")" = 413 ] || fail 413 "$(code "$r")"; ok "record too large 413"

# Paging: 1200 records in 3 pushes, then pull them in pages.
for p in 0 1 2; do
  CH=$(jq -nc --argjson p $p '[range(0;400) | {kind:"review", id:"r\($p)-\(.)", data:{n:.}, updatedAt:1}]')
  post "$KEY" "{\"since\":0,\"device\":\"P\",\"changes\":$CH}" >/dev/null
done
n=0; cur=0; pages=0
while :; do
  req="{\"since\":$cur,\"device\":\"Q\",\"changes\":[]}"; r=$(post "$KEY" "$req"); r=$(body "$r")
  n=$((n + $(echo "$r" | jq '[.changes[] | select(.kind=="review")] | length'))); cur=$(echo "$r" | jq .cursor); pages=$((pages+1))
  [ "$(echo "$r" | jq .more)" = true ] || break
done
[ $n = 1200 ] && [ $pages = 2 ] || fail paging "n=$n pages=$pages"; ok "1200 records in $pages pages"
node "$(dirname "$0")/test-live.mjs" "${1:-http://localhost:8787}"
echo "all passed"
