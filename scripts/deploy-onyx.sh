#!/usr/bin/env bash
# Deploys manyhands to a gno.land chain (default: the Onyx testnet).
#
#   scripts/deploy-onyx.sh <gnokey-key-name>
#
# Onyx only accepts packages under the deployer's own address namespace,
# so the packages are built for gno.land/{p,r}/<your-g1-address>/manyhands/<version>/...
# Each package is enabled by the chain a few seconds after it is added, and
# a package can only import packages that are already enabled, so this
# script deploys in dependency order and waits between steps.
#
# Overridable through the environment:
#   CHAIN_ID     (onyx-1)
#   REMOTE       (https://rpc.onyx.testnets.gno.land:443)
#   GAS_WANTED   (30000000)
#   GAS_FEE      (1000000ugnot)
#   GNOKEY_ARGS  extra flags passed to every gnokey call
#   MANYHANDS_VERSION (v3) path segment; published packages are immutable,
#                so redeploying changed realms needs a new version
#   RETRY_SECS   (10) pause between attempts while an import is not enabled yet
#   ATTEMPTS     (6)  addpkg attempts per package
#   READY_POLLS  (30) reads (every RETRY_SECS) while waiting for a realm
#
# On mainnet a package that passes review is only enabled about an hour
# later, and each package waits for the one it imports, so use e.g.:
#   CHAIN_ID=gnoland-1 REMOTE=https://rpc.gno.land:443 GAS_FEE=100000ugnot \
#   RETRY_SECS=60 ATTEMPTS=180 READY_POLLS=180 scripts/deploy-onyx.sh <key>
# A refused simulation is not broadcast, so retries cost nothing.
set -euo pipefail

KEY="${1:?usage: $0 <gnokey-key-name>}"
CHAIN_ID="${CHAIN_ID:-onyx-1}"
REMOTE="${REMOTE:-https://rpc.onyx.testnets.gno.land:443}"
GAS_WANTED="${GAS_WANTED:-30000000}"
GAS_FEE="${GAS_FEE:-1000000ugnot}"
read -r -a EXTRA <<<"${GNOKEY_ARGS:-}"
RETRY_SECS="${RETRY_SECS:-10}"
ATTEMPTS="${ATTEMPTS:-6}"
READY_POLLS="${READY_POLLS:-30}"

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
command -v gnokey >/dev/null || { echo "gnokey not found in PATH" >&2; exit 1; }

ADDR="$(gnokey list "${EXTRA[@]}" | grep -E "\. ${KEY} \(" | grep -oE 'addr: g1[a-z0-9]+' | cut -d' ' -f2 || true)"
[ -n "$ADDR" ] || { echo "no key named '$KEY' in gnokey" >&2; exit 1; }

VERSION="${MANYHANDS_VERSION:-v3}"
OUT="$ROOT/build/deploy-$ADDR-$VERSION"
rm -rf "$OUT"
MANYHANDS_VERSION="$VERSION" "$ROOT/scripts/build.sh" "$ADDR" "$OUT" >/dev/null

P="gno.land/p/$ADDR/manyhands/$VERSION"
R="gno.land/r/$ADDR/manyhands/$VERSION"

echo "deployer:  $ADDR"
echo "chain:     $CHAIN_ID via $REMOTE"
echo

# Returns 0 once the realm answers a read through the VM.
realm_ready() {
  gnokey query vm/qeval -data "$1.Count()" -remote "$REMOTE" >/dev/null 2>&1 ||
    gnokey query vm/qeval -data "$1.HasDecision(0)" -remote "$REMOTE" >/dev/null 2>&1 ||
    gnokey query vm/qeval -data "$1.IsCompleted(0)" -remote "$REMOTE" >/dev/null 2>&1
}

addpkg() { # <dir> <pkgpath>
  local dir="$1" path="$2" out
  for attempt in $(seq 1 "$ATTEMPTS"); do
    echo "→ addpkg $path (attempt $attempt)"
    if out="$(gnokey maketx addpkg "${EXTRA[@]}" \
      -pkgdir "$dir" -pkgpath "$path" \
      -gas-fee "$GAS_FEE" -gas-wanted "$GAS_WANTED" \
      -broadcast -chainid "$CHAIN_ID" -remote "$REMOTE" "$KEY" 2>&1)"; then
      echo "$out" | grep -E "OK!|HEIGHT|TX HASH" | sed 's/^/    /'
      echo "$path	$(echo "$out" | grep -oE 'TX HASH: +[A-Za-z0-9+/=]+' | awk '{print $3}')" >>"$OUT/tx-hashes.tsv"
      return 0
    fi
    if echo "$out" | grep -qiE "already exist"; then
      echo "    already on chain, skipping"
      return 0
    fi
    echo "$out" | tail -4 | sed 's/^/    /'
    # Most often an import that the chain has not enabled yet.
    sleep "$RETRY_SECS"
  done
  echo "giving up on $path; check its GPAS status (testnet: gpas.latest.testnets.gno.land, mainnet: gpas.gno.land)" >&2
  exit 1
}

wait_ready() { # <realm path>
  printf "  waiting for %s to be enabled" "$1"
  for _ in $(seq 1 "$READY_POLLS"); do
    if realm_ready "$1"; then echo " ok"; return 0; fi
    printf "."; sleep "$RETRY_SECS"
  done
  echo; echo "$1 did not become callable; check its GPAS status" >&2
  exit 1
}

: >"$OUT/tx-hashes.tsv"
addpkg "$OUT/p/flow" "$P/flow"
sleep 6
addpkg "$OUT/r/registry" "$R/registry";         wait_ready "$R/registry"
addpkg "$OUT/r/verification" "$R/verification"; wait_ready "$R/verification"
addpkg "$OUT/r/completion" "$R/completion";     wait_ready "$R/completion"

cat <<EOF

deployed. transaction hashes are in $OUT/tx-hashes.tsv

set this in the web app (web/.env.local or the Vercel project):
  NEXT_PUBLIC_MANYHANDS_NAMESPACE=$ADDR
  NEXT_PUBLIC_MANYHANDS_VERSION=$VERSION (the app default)
EOF
