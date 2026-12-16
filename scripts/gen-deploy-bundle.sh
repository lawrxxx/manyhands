#!/usr/bin/env bash
# Writes web/src/app/deploy/bundle.json: the four manyhands packages built for
# a namespace (default: the deployer address), in deploy order, for the /deploy
# page to sign with Adena.
#
#   scripts/gen-deploy-bundle.sh [namespace]
set -euo pipefail
NS="${1:-g1kh3qgzy35h09wlz7um58jqu0zvckrvk9cmvvrm}"
VERSION="${MANYHANDS_VERSION:-v3}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
MANYHANDS_VERSION="$VERSION" "$ROOT/scripts/build.sh" "$NS" "$TMP" >/dev/null
python3 - "$TMP" "$NS" "$VERSION" "$ROOT/web/src/app/deploy/bundle.json" <<'PY'
import json, os, sys
tmp, ns, ver, out = sys.argv[1:]
pkgs = []
for kind, name in [("p", "flow"), ("r", "registry"), ("r", "verification"), ("r", "completion")]:
    d = os.path.join(tmp, kind, name)
    files = [{"name": f, "body": open(os.path.join(d, f)).read()} for f in sorted(os.listdir(d))]
    pkgs.append({"name": name, "path": f"gno.land/{kind}/{ns}/manyhands/{ver}/{name}", "files": files})
os.makedirs(os.path.dirname(out), exist_ok=True)
json.dump({"namespace": ns, "version": ver, "packages": pkgs}, open(out, "w"), indent=1)
print(out)
PY
