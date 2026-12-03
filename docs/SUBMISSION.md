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
the version without escrow (v1) is on chain under
`gno.land/r/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/`. Its two workflows were run with real
transactions, including one with two separate Adena accounts in the live app.
Packages on gno.land are immutable, so each version has its own path.

## Demo video storyboard (about 2.5 minutes)

You need three Adena accounts: funder, reviewer and grantee.

| # | time | screen | voice-over |
| --- | --- | --- | --- |
| 1 | 0:00 | Landing page | "Grant programs pay in milestones, but usually one multisig or admin controls the money. manyhands splits it across three gno.land realms that don't trust each other." |
| 2 | 0:15 | The three realm cards → gnoweb registry page | "The registry holds the money, verification records the reviewer's decision, completion lets the grantee claim." |
| 3 | 0:30 | As the funder: Fund → milestone, grantee, 5 GNOT, reviewer → sign | "I fund a milestone. The 5 GNOT goes to the registry realm's own address, not to a person." |
| 4 | 0:45 | Milestone page: awaiting review, "held in escrow by realm A", tx hash; dashboard shows escrow = bank balance | "It's in escrow, and anyone can check the escrow is fully backed." |
| 5 | 0:55 | Milestone page as the funder: no approve or claim button; terminal: `gnokey maketx call … completion.Complete` → refused | "The page only shows what I'm allowed to do. Even if I call realm C directly, it refuses. The rule is on-chain." |
| 6 | 1:10 | Switch to the reviewer → Review queue → Approve | "The reviewer approves. Realm B records it and calls the registry in the same transaction." |
| 7 | 1:25 | Milestone page: review deadline shown; funder sees "you can take the grant back after …" | "If the reviewer goes quiet, the funder isn't stuck: after the deadline they can take the grant back. Only the grantee can claim." |
| 8 | 1:40 | Switch to the grantee → **Claim 5 GNOT** → paid out; wallet balance up | "The grantee claims. Realm C records it once, and the registry pays out in the same transaction." |
| 9 | 1:55 | Second milestone → reviewer rejects → "refunded to the funder" | "If the work is rejected, the funder is refunded automatically." |
| 10 | 2:10 | Tx links in the RPC; editor showing `requireCaller` and the attacker test | "Every step is independently checkable, and a forged payout from another realm is refused." |
| 11 | 2:25 | Dashboard | "Independent realms, one shared outcome." |
