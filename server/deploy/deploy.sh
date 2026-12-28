#!/usr/bin/env bash
# Puts the server in ~/apps/app246-server and restarts only its own service. If the new one does not answer, the previous one comes back.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"; to="$HOME/apps/app246-server"; old="$to.previous"
cd "$here"; npm run -s typecheck; npm test --silent >/dev/null
mkdir -p "$to" "$HOME/.config/systemd/user"
rm -rf "$old"; cp -a "$to" "$old"
rsync -a --delete src package.json "$to/"
git -C "$here" rev-parse HEAD > "$to/VERSION" 2>/dev/null || true
install -m 644 deploy/app246-api.service "$HOME/.config/systemd/user/app246-api.service"
systemctl --user daemon-reload; systemctl --user enable -q app246-api; systemctl --user restart app246-api
alive() { for _ in $(seq 15); do sleep 1; ( set -a; . "$HOME/.config/app246/server.env"; printf 'header = "x-edge-key: %s"\n' "$EDGE_KEY" | curl -fsS -m 3 -K - "http://127.0.0.1:${PORT:-3170}/health" ) 2>/dev/null && return 0; done; return 1; }
if alive; then echo; echo "deployed"; else
  echo "the new server does not answer, going back" >&2
  [ -d "$old/src" ] && rsync -a --delete "$old/" "$to/" && systemctl --user restart app246-api
  exit 1
fi
