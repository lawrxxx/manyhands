#!/usr/bin/env bash
# Prepare the gno packages for deployment under a namespace.
#
#   scripts/build.sh <namespace> [outdir]
#
# MANYHANDS_VERSION (default v2) is added to every path, e.g.
# gno.land/r/<g1...>/manyhands/v2/registry. Published packages are
# immutable, so a new version of the realms needs new paths.
#
# Source code lives under the placeholder paths gno.land/{p,r}/manyhands/...
# On a shared network you deploy under a namespace you own, usually your
# address: gno.land/r/<g1...>/manyhands/registry. This script copies the
# deployable packages to <outdir> (default build/<namespace>) and rewrites
# every package path: gnomod.toml modules, imports, and the realm-path
# constants the registry uses to authorise callers.
set -euo pipefail

NS="${1:?usage: scripts/build.sh <namespace> [outdir]}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${2:-$ROOT/build/$NS}"
VERSION="${MANYHANDS_VERSION:-v2}"

if [[ ! "$NS" =~ ^[a-z0-9_]+$ ]]; then
  echo "invalid namespace: $NS" >&2
  exit 1
fi
if [[ ! "$VERSION" =~ ^v[0-9]+$ ]]; then
  echo "invalid MANYHANDS_VERSION: $VERSION" >&2
  exit 1
fi

rm -rf "$OUT"
mkdir -p "$OUT/p" "$OUT/r"
cp -r "$ROOT/gno/p/flow" "$OUT/p/flow"
for r in registry verification completion; do
  cp -r "$ROOT/gno/r/$r" "$OUT/r/$r"
done

find "$OUT" -type f \( -name '*.gno' -o -name 'gnomod.toml' \) -print0 |
  xargs -0 sed -i \
    -e "s#gno.land/r/manyhands/#gno.land/r/$NS/manyhands/$VERSION/#g" \
    -e "s#gno.land/p/manyhands/#gno.land/p/$NS/manyhands/$VERSION/#g"

echo "$OUT"
