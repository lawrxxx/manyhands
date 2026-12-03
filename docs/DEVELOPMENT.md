# Local development

## Requirements

- Go 1.25+ (per gno's go.mod) and a checkout of [gnolang/gno](https://github.com/gnolang/gno) at
  tag `v1.8.1`, the version Onyx runs. Install the tools from it:
  ```bash
  git clone --branch v1.8.1 --depth 1 https://github.com/gnolang/gno.git ~/src/gno
  ```
  ```bash
  cd ~/src/gno && make install
  ```
  This puts `gno`, `gnokey` and `gnodev` in `~/go/bin`.
- Node.js 20+.

## Gno tests

```bash
cd gno && gno test ./...
```

- `p/flow/flow_test.gno` covers the transition table and the validators.
- `r/scenarios/z0_happy_path_filetest.gno` covers create, approve and complete
  across all three realms, checking each realm's state.
- `r/scenarios/z1_rules_filetest.gno` covers every rule that must fail:
  completing early, completing twice, unknown ids, the wrong verifier, the
  wrong completer, direct calls to the registry, bad input.

Integration test on a real in-memory node: real transactions, real
`addpkg`, and a deployed attacker realm.

```bash
GNOROOT=~/src/gno scripts/test-integration.sh
```

## Local chain

Build the packages for a local key's namespace and start gnodev from that
folder:

```bash
gnokey add mh-creator
```
```bash
scripts/build.sh "$(gnokey list | grep mh-creator | grep -oE 'g1[a-z0-9]{38}')" build/local
```
```bash
cd build/local && touch gnowork.toml && gnodev local -no-watch -chain-id dev
```

gnodev serves RPC on `127.0.0.1:26657` and gnoweb on `127.0.0.1:8888`.
Alternatively, deploy to the running gnodev with the deploy script:

```bash
CHAIN_ID=dev REMOTE=http://127.0.0.1:26657 scripts/deploy-onyx.sh mh-creator
```

## Web app

```bash
cd web && cp .env.example .env.local
```

In `.env.local`, set:

```
NEXT_PUBLIC_GNO_CHAIN_ID=dev
NEXT_PUBLIC_GNO_RPC_URL=http://127.0.0.1:26657
NEXT_PUBLIC_GNOWEB_URL=http://127.0.0.1:8888
NEXT_PUBLIC_MANYHANDS_NAMESPACE=<the g1 address you built for>
```

```bash
npm install && npm run dev
```

Adena can add the `dev` network itself when you connect.

## End-to-end test

`tests/e2e/journey.js` drives the built app in Chromium through 24 checks
using real transactions on the local chain. It signs with `gnokey` keys
`mh-creator`, `mh-verifier` and `mh-outsider` (funder, reviewer, grantee), which must have empty passwords and funds on
the local chain. It doesn't use Adena: `tests/e2e/wallet-shim.js` provides
`window.adena`. Forbidden calls (the funder approving or claiming) are signed straight through the shim, since the app never shows them.

```bash
cd web && npm run build && npm start
```
```bash
APP_URL=http://localhost:3000 node tests/e2e/journey.js --screenshots docs/screenshots
```
