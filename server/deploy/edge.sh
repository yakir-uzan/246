#!/usr/bin/env bash
# Publishes the Cloudflare address (app246-api.pages.dev) and gives it the key and our server's address as secrets. Nothing secret is printed.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"; stage="$(mktemp -d)"; trap 'rm -rf "$stage"' EXIT
cp "$here/edge/_worker.js" "$stage/"; printf 'User-agent: *\nDisallow: /\n' > "$stage/robots.txt"
up() { PAGES_PROJECT=app246-api python3 "$HOME/projects/uy-apps/scripts/pages-deploy.py" "$stage"; }
[ "${1:-}" = first ] && up
python3 - <<'P'
import json, pathlib, urllib.request
h = pathlib.Path.home(); c = h / '.config/cloudflare'
env = dict(l.split('=', 1) for l in (h / '.config/app246/server.env').read_text().split() if '=' in l)
v = {k: {'type': 'secret_text', 'value': env[k]} for k in ('EDGE_KEY', 'ORIGIN')}
r = urllib.request.Request(f"https://api.cloudflare.com/client/v4/accounts/{(c / 'account-id').read_text().strip()}/pages/projects/app246-api", method='PATCH',
    data=json.dumps({'deployment_configs': {'production': {'env_vars': v}}}).encode(),
    headers={'Authorization': 'Bearer ' + (c / 'pages-token').read_text().strip(), 'Content-Type': 'application/json'})
print('secret set:', json.load(urllib.request.urlopen(r, timeout=60))['success'])
P
up
