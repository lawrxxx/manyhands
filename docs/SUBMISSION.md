# Submission

## Project description

**manyhands — independent realms. one shared outcome.**

Grant programs pay out in milestones: the funder commits money, a reviewer
checks the work, the grantee gets paid. Today that usually runs through one
multisig or one admin, and whoever controls it can pay early, pay twice, or
not pay at all.

manyhands puts each step in its own gno.land realm, and the realms don't trust
each other:

- **realm A, registry**: records the milestone, its funder, grantee and
  reviewer, and holds the grant in escrow in its own address.
- **realm B, verification**: lets only the named reviewer approve or reject,
  then tells the registry through a cross-realm call. A rejection refunds the
  funder in the same transaction.
- **realm C, completion**: lets only the grantee claim an approved milestone,
  exactly once. It then tells the registry, which pays the grantee in the
  same transaction.

The registry only accepts a status change, and only moves money, when the
call comes from the realm that owns that step. It identifies the caller
through gno's interrealm `cur.Previous()` and checks every change against one
shared transition table. A user can't call the registry directly, and a
third-party realm can't forge an approval or a payout. If any realm in a step
panics, the whole step reverts, coins included. The escrow is auditable: the
registry's bank balance always equals the sum of grants it holds.

The web app (Next.js, Adena) funds, reviews and pays out milestones with real
transactions and real GNOT. It reads all state live from the realms, shows
each step's transaction hash, and never shows a step as done before the chain
confirms it. It also lets you send a forbidden transaction on purpose, such as
claiming before approval or as the wrong person, to watch the realm refuse it.

**Built with:** gno v1.8.1 interrealm (`cross`, `realm`), Next.js 16, Tailwind
4, SWR, Adena wallet.

**Tests:** gno unit tests and filetests; an integration test on a real
in-memory node that checks escrow against actual bank balances, a deployed
attacker realm and an atomicity check; and a 24-step browser journey with
three accounts on a local chain.

## Links

- Repository: https://github.com/lawrxxx/manyhands
- App: https://manyhands-web.vercel.app
- Realms on Onyx: https://onyx.testnets.gno.land/r/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/v3/registry

## Verification status (checked 2026-12-11)

| package (v3) | on onyx-1 | addpkg block | GPAS | on-chain source = repo |
| --- | --- | --- | --- | --- |
| `p/.../manyhands/v3/flow` | yes | 1595681 | passed 2026-12-03 12:16 UTC | identical |
| `r/.../manyhands/v3/registry` | yes | 1595684 | passed 2026-12-03 12:17 UTC | identical |
| `r/.../manyhands/v3/verification` | yes | 1595693 | passed 2026-12-03 12:17 UTC | identical |
| `r/.../manyhands/v3/completion` | yes | 1595702 | passed 2026-12-03 12:18 UTC | identical |

- GPAS: `https://gpas.onyx.testnets.gno.land/?path=<package path>`.
- All nine transactions in the table above were confirmed `success: true` on
  the onyx indexer (blocks 1595681 to 1595717).
- Onyx runs gno v1.8.1-rc.1. Locally, with gno built from that tag:
  `gno lint`, `gno test ./...` (flow unit tests and the scenario filetests)
  and `scripts/test-integration.sh` (in-memory node) all pass, and
  `next build` succeeds.

## Transaction references (Onyx)

The current version (v3: escrow, review deadline and reclaim) is deployed on `onyx-1`:

- [`gno.land/p/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/v3/flow`](https://onyx.testnets.gno.land/p/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/v3/flow)
- [`gno.land/r/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/v3/registry`](https://onyx.testnets.gno.land/r/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/v3/registry)
- [`gno.land/r/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/v3/verification`](https://onyx.testnets.gno.land/r/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/v3/verification)
- [`gno.land/r/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/v3/completion`](https://onyx.testnets.gno.land/r/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/v3/completion)

| step | realm | tx hash |
| --- | --- | --- |
| addpkg flow | p/flow | [`GwmBj0hnTL…`](https://rpc.onyx.testnets.gno.land/tx?hash=%22GwmBj0hnTLd%2B0UzkKZmjHUPVDG%2B3AxChc0aOzW9igTo%3D%22) |
| addpkg registry | A | [`a2UJ9uGnqE…`](https://rpc.onyx.testnets.gno.land/tx?hash=%22a2UJ9uGnqEB634DAYlJKsk9NedGkheimqYyws9WkSEc%3D%22) |
| addpkg verification | B | [`cWzDFeVo7n…`](https://rpc.onyx.testnets.gno.land/tx?hash=%22cWzDFeVo7nyZxgcJB6cFO3YVBVVWFkUbSXd%2F7wnocvI%3D%22) |
| addpkg completion | C | [`jJFj5UswGJ…`](https://rpc.onyx.testnets.gno.land/tx?hash=%22jJFj5UswGJHczLHq8AemeAm0czh2MOT38yjVAw3LmYY%3D%22) |
| fund milestone 1, 1 GNOT held | A | [`UozMyRsN0+…`](https://rpc.onyx.testnets.gno.land/tx?hash=%22UozMyRsN0%2BCfX4Z2ngA5Oa6LM6n6QI%2FAshNKGwTPI7E%3D%22) |
| approve milestone 1 | B → A | [`bN4A063EV5…`](https://rpc.onyx.testnets.gno.land/tx?hash=%22bN4A063EV5eRxcmOZloZElO4rXJQ3wF%2BNiKL0ZX5ZUI%3D%22) |
| claim milestone 1, 1 GNOT paid | C → A | [`3f9m6UJF3u…`](https://rpc.onyx.testnets.gno.land/tx?hash=%223f9m6UJF3uLLrp%2F7QycPdN4bSWzW2N3a8qdWQ6hFWGw%3D%22) |
| fund milestone 2, 1 GNOT held | A | [`g+Qu7hlt+a…`](https://rpc.onyx.testnets.gno.land/tx?hash=%22g%2BQu7hlt%2BaVpvs9YFIuldVdC0aHK%2FtUsDVOKHxxwIJM%3D%22) |
| reject milestone 2, 1 GNOT refunded | B → A | [`LNVtly+g1X…`](https://rpc.onyx.testnets.gno.land/tx?hash=%22LNVtly%2Bg1XvSdj1mFlQlBXWmWh3gItCd%2BlKJ%2FL0gxnw%3D%22) |

The smoke test ran from the deployer, which acted as funder, reviewer and
grantee. A reclaim of milestone 1 before its deadline was refused ("still
within its review deadline"). Final stats: 1 paid, 1 refunded, nothing held.
The rules for separate accounts are covered by the integration test and the
e2e journey.

v2 is still on chain under `gno.land/r/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/v2/`, and
the version without escrow (v1) is on chain under the unversioned path
`gno.land/r/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/` (there is no `.../manyhands/v1/` path). Its two workflows were run with real
transactions, including one with two separate Adena accounts in the live app.
Packages on gno.land are immutable, so each version has its own path.

## Demo video storyboard (about 2.5 minutes)

One Adena account plays funder, reviewer and grantee. Rules that need separate
accounts are shown from the integration test in a terminal.

Before recording: in a terminal, set
`B=gno.land/r/<your-g1-address>/manyhands/v3` and have `gnokey` ready with the
same account's key, pointed at `-remote https://rpc.onyx.testnets.gno.land:443 -chainid onyx-1`.

| # | time | screen | voice-over |
| --- | --- | --- | --- |
| 1 | 0:00 | Landing page | "Grant programs pay in milestones, but usually one admin controls the money. manyhands splits it across three gno.land realms that don't trust each other." |
| 2 | 0:15 | The three realm cards → gnoweb registry page | "The registry holds the money, verification records the reviewer's decision, completion lets the grantee claim." |
| 3 | 0:30 | Fund a milestone: your own address as grantee and reviewer, 1 GNOT, 30-day deadline. Show the self-review warning, then sign | "I fund a milestone. For this demo I play every role, and the app warns me about that. The GNOT goes to the registry realm, not to a person." |
| 4 | 0:45 | Milestone page: awaiting review, held safely, deadline shown, tx link; dashboard shows fully backed | "It's held, and anyone can check it's fully backed. If the reviewer goes quiet, the funder can take it back after the deadline." |
| 5 | 0:55 | Terminal: `gnokey maketx call -pkgpath $B/completion -func Complete -args <id> …` → "has not been approved by the verification realm" | "I try to pay out before review, straight to the chain. Realm C refuses. The rule is on-chain, not in this page." |
| 6 | 1:05 | Terminal: `… -pkgpath $B/registry -func Reclaim -args <id> …` → "still within its review deadline" | "Taking it back early is refused too." |
| 7 | 1:15 | Back in the app as reviewer: Review work → Approve | "Now I approve as the reviewer. Realm B records it and tells the registry in the same transaction." |
| 8 | 1:30 | **Claim 1 GNOT** → paid; Adena balance up | "And claim as the grantee. Realm C records it once, and the registry pays out." |
| 9 | 1:45 | Second milestone → Reject → "refunded to the funder" | "If the work is rejected, the funder is refunded automatically." |
| 10 | 2:00 | Terminal: `scripts/test-integration.sh` passing; editor on `tests/integration/manyhands.txtar` showing carol/dave refused | "With separate accounts, the integration test shows the rest: only the named reviewer can review, only the grantee can claim, only the funder can take it back, and a forged call from another realm is refused." |
| 11 | 2:20 | Dashboard + payment history tx links | "Every step links to its transaction. Independent realms, one shared outcome." |
