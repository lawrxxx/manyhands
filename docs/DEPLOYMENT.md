# Deployment

There are two parts: the gno packages go to the Onyx testnet (`onyx-1`), and
the web app goes to Vercel.

> Status: the deploy script has been run successfully against a local gnodev
> chain only. Nothing in this repository has been deployed to Onyx yet. Fill
> in `docs/SUBMISSION.md` with real tx hashes once it is.

## Onyx facts this relies on

Taken from the gno.land docs for Onyx (gno v1.8.1):

- **Chain id** `onyx-1`. **RPC** `https://rpc.onyx.testnets.gno.land:443`.
  **gnoweb** `https://onyx.testnets.gno.land`.
- **Namespaces are enforced.** You can only add packages under your own
  address: `gno.land/r/<your-g1-address>/...` and `gno.land/p/<your-g1-address>/...`.
  `scripts/build.sh` rewrites the `manyhands` paths for this.
- **New code starts inert.** A package is enabled shortly after `addpkg` once
  the chain's review oracle passes it, and it can only import packages that
  are already enabled. The deploy script therefore adds packages in order
  (`flow` → `registry` → `verification` → `completion`) and waits for each
  realm to answer a read. If something stays disabled, its status is on
  `https://gpas.latest.testnets.gno.land`.
- **Fees.** Gas costs at least 1 ugnot per 1000 gas (the floor can rise), and
  storage costs a deposit of 100 ugnot per byte.

## 1. Key and funds

```bash
gnokey add manyhands-deployer
```

Write down the mnemonic somewhere safe and offline. Never commit it.

Fund the printed `g1...` address with test GNOT from the Onyx faucet linked in
the gno.land docs. The four packages are about 22 KB, so about 2.2 GNOT of storage deposit, plus
the gas fee of each `addpkg` (1 GNOT each with the script's default). Budget
about 10 GNOT. Users of the app also need a little GNOT for each action they
sign.

Check the balance:

```bash
gnokey query bank/balances/<g1-address> -remote https://rpc.onyx.testnets.gno.land:443
```

## 2. Deploy the packages

```bash
scripts/deploy-onyx.sh manyhands-deployer
```

The script:

1. Builds `build/deploy-<address>/` with namespaced paths.
2. Runs, for each package in order:
   ```
   gnokey maketx addpkg -pkgdir <dir> -pkgpath <path> \
     -gas-fee 1000000ugnot -gas-wanted 30000000 \
     -broadcast -chainid onyx-1 -remote https://rpc.onyx.testnets.gno.land:443 <key>
   ```
   It retries while an import isn't enabled yet, and skips a package that
   already exists.
3. Waits until each realm answers a `vm/qeval` read.
4. Writes every tx hash to `build/deploy-<address>/tx-hashes.tsv`.

`GAS_FEE`, `GAS_WANTED`, `CHAIN_ID` and `REMOTE` can be overridden through the
environment, for example if the gas floor has risen.

Check the result in a browser:
`https://onyx.testnets.gno.land/r/<g1-address>/manyhands/registry`

Or from the command line:

```bash
gnokey query vm/qeval -data 'gno.land/r/<g1-address>/manyhands/registry.StatsJSON()' -remote https://rpc.onyx.testnets.gno.land:443
```

The packages can't be redeployed to the same path. To ship a change, deploy
from a new key (a new namespace) and point the app at it.

## 3. Web app on Vercel

1. Push the repository to GitHub (public).
2. In Vercel: **Add New → Project**, import the repo, and set **Root Directory**
   to `web`. The framework is detected as Next.js.
3. Add the environment variables (see `web/.env.example`):

   | name | value |
   | --- | --- |
   | `NEXT_PUBLIC_GNO_CHAIN_ID` | `onyx-1` |
   | `NEXT_PUBLIC_GNO_CHAIN_NAME` | `Gno.land Onyx testnet` |
   | `NEXT_PUBLIC_GNO_RPC_URL` | `https://rpc.onyx.testnets.gno.land:443` |
   | `NEXT_PUBLIC_GNOWEB_URL` | `https://onyx.testnets.gno.land` |
   | `NEXT_PUBLIC_MANYHANDS_NAMESPACE` | your deployer `g1...` address |

4. Deploy. `NEXT_PUBLIC_*` values are inlined at build time, so redeploy after
   you change them.

Without `NEXT_PUBLIC_MANYHANDS_NAMESPACE` the app shows a "not connected to a
deployment" banner and reads nothing. It never falls back to sample data.

## 4. Smoke test on Onyx

With Adena on the Onyx network (the app offers to switch or add it):

1. Connect, then create a workflow naming a second address as verifier.
2. Click **Send it anyway** on completion: realm C must refuse.
3. Switch Adena to the verifier account and approve.
4. Switch back to the creator and complete.
5. Open each tx link and the realm pages on gnoweb.

Record the hashes in `docs/SUBMISSION.md`.
