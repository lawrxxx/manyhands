#!/usr/bin/env bash
# Run tests/integration/manyhands.txtar on an in-memory gnoland node.
#
# Requires a checkout of github.com/gnolang/gno at the version the target
# network runs (onyx: v1.8.1), given as GNOROOT. The script builds the
# packages for test1's namespace, embeds them in the txtar, and runs it with
# gno's own integration harness (gno.land/pkg/integration).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
: "${GNOROOT:?set GNOROOT to a gnolang/gno checkout (tag v1.8.1)}"
TEST1=g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5 # the harness's default test1 key

BUILD="$(mktemp -d)"
trap 'rm -rf "$BUILD"; rm -f "$GNOROOT/gno.land/pkg/integration/testdata/manyhands.txtar"' EXIT
"$ROOT/scripts/build.sh" "$TEST1" "$BUILD/pkgs" >/dev/null

TXTAR="$GNOROOT/gno.land/pkg/integration/testdata/manyhands.txtar"
# testscript does not word-split variables, so expand $GAS textually.
GAS='-gas-fee 2000000ugnot -gas-wanted 50000000 -chainid=tendermint_test'
sed "s/\$GAS/$GAS/g" "$ROOT/tests/integration/manyhands.txtar" >"$TXTAR"
(cd "$BUILD" && find pkgs -type f \( -name '*.gno' -o -name gnomod.toml \) | sort | while read -r f; do
  printf '\n-- %s --\n' "$f"
  cat "$f"
done) >>"$TXTAR"

cd "$GNOROOT/gno.land/pkg/integration"
go test -count=1 -run 'TestTestdata/manyhands$' . "$@"
