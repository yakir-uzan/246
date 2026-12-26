#!/usr/bin/env bash
# Builds the phone bundle once after the dev server starts, so the first open in Expo Go does not time out.
set -u
P="${1:-8099}"
for _ in $(seq 60); do
  U=$(curl -s -m 20 -H 'expo-platform: android' -H 'accept: application/expo+json,application/json' "localhost:$P" | grep -o '"launchAsset":{[^}]*' | grep -o 'https://[^"]*')
  [ -n "$U" ] && break; sleep 3
done
[ -n "${U:-}" ] && curl -s -m 900 -o /dev/null -w "bundle ready %{http_code} %{size_download}\n" "http://localhost:$P/${U#https://*/}"
exit 0
