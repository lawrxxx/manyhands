# Submission

## Project description

**manyhands — independent realms. one shared outcome.**

Many real processes need several parties to sign off in order: someone asks,
someone checks, someone closes. Usually one database and one admin hold all
the steps, and whoever controls that system can skip any of them.

manyhands splits a workflow across three gno.land realms that don't trust
each other:

- **realm A, registry**: records the workflow, its creator and its assigned
  verifier, and owns its status.
- **realm B, verification**: lets only the assigned verifier approve or
  reject it, then tells the registry through a cross-realm call.
- **realm C, completion**: lets the creator complete it, only after B
  approved it, and only once. It then tells the registry.

The registry only accepts a status change from the realm that owns that step.
It identifies the caller through gno's interrealm `cur.Previous()`, and it
checks every change against one shared transition table. A user can't call the
registry directly, and a third-party realm can't forge an approval. Each step
is a single transaction: if any realm in it panics, every realm it touched
reverts.

The web app (Next.js, Adena) creates, verifies and completes workflows with
real transactions. It reads all state live from the realms, shows each step's
transaction hash, and never shows a step as done before the chain confirms it.
It also lets you send a forbidden transaction on purpose to watch the realm
refuse it.

**Built with:** gno v1.8.1 interrealm (`cross`, `realm`), Next.js 16, Tailwind
4, SWR, Adena wallet.

**Tests:** gno unit tests and filetests; an integration test on a real
in-memory node that includes a deployed attacker realm and an atomicity check;
and an 18-step browser journey on a local chain.

## Links

- Repository: https://github.com/lawrxxx/manyhands
- App: https://manyhands-web.vercel.app
- Realms on Onyx: https://onyx.testnets.gno.land/r/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/registry

## Transaction references (Onyx)

Deployed on `onyx-1` under namespace `g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva`:

- `gno.land/p/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/flow`
- [`gno.land/r/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/registry`](https://onyx.testnets.gno.land/r/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/registry)
- [`gno.land/r/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/verification`](https://onyx.testnets.gno.land/r/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/verification)
- [`gno.land/r/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/completion`](https://onyx.testnets.gno.land/r/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/completion)

| step | realm | tx hash | block |
| --- | --- | --- | --- |
| addpkg flow | p/flow | [`kOv5faJ2R7…`](https://rpc.onyx.testnets.gno.land/tx?hash=%22kOv5faJ2R7JrybTMJpOkFAynuuAvcZEVEDkATq8LidM%3D%22) | 1592558 |
| addpkg registry | A | [`LyL3OkljqX…`](https://rpc.onyx.testnets.gno.land/tx?hash=%22LyL3OkljqX%2FfdXQPczfG6Lo4YkAelCvxjCoLlBjqLBo%3D%22) | 1592561 |
| addpkg verification | B | [`n0km2bb5D2…`](https://rpc.onyx.testnets.gno.land/tx?hash=%22n0km2bb5D2y90%2BKJpZflg007aS36pacxtxssGAU18VQ%3D%22) | 1592575 |
| addpkg completion | C | [`gxAan2inmh…`](https://rpc.onyx.testnets.gno.land/tx?hash=%22gxAan2inmhtKV9ex3QtTpGN8cFW4XDaJEg5VhfpIYW4%3D%22) | 1592584 |
| create workflow 1 | A | [`FYENOTr7kZ…`](https://rpc.onyx.testnets.gno.land/tx?hash=%22FYENOTr7kZ8R9g9a1OD%2BnYesQrPGnXcOTpzd5cHWCrU%3D%22) | 1592599 |
| approve workflow 1 | B → A | [`em1GnCoDU6…`](https://rpc.onyx.testnets.gno.land/tx?hash=%22em1GnCoDU6B1yLn%2BaLjMh8pNHISN9H608kyU7AocmZs%3D%22) | 1592600 |
| complete workflow 1 | C → A | [`SHunc9hP0t…`](https://rpc.onyx.testnets.gno.land/tx?hash=%22SHunc9hP0tocVEbbNk7JcPrdZQ5B%2FdmOtYt2F36FAiE%3D%22) | 1592601 |

Refused on onyx-1, as intended. These were refused in simulation, so there is
no tx hash:

- complete workflow 1 before approval → `workflow 1 has not been approved by the verification realm`
- complete workflow 1 a second time → `workflow 1 is already completed`
- a user calling `registry.RecordVerification` directly → `unauthorized: only gno.land/r/…/manyhands/verification may call this`

Workflow 1 was a smoke test from the deployer, acting as both creator and
verifier.

Workflow 2 was run end to end in the live app with Adena and two separate
accounts. The creator (`g1kh3qgzy…cmvvrm`) created and completed it; the
verifier (`g1alf3hhc…n6ujn3`) approved it:

| step | realm | tx hash | block |
| --- | --- | --- | --- |
| create workflow 2 | A | [`N+vf3Q6X6O…`](https://rpc.onyx.testnets.gno.land/tx?hash=%22N%2Bvf3Q6X6OEugvKWfPNmVsrhpeTWliK1wEifjva%2FvXo%3D%22) | 1593335 |
| approve workflow 2 (verifier account) | B → A | [`A6IbAafq6H…`](https://rpc.onyx.testnets.gno.land/tx?hash=%22A6IbAafq6HCsyGXB7DDxPsn7p4peNH5MUyUeaEdKZoA%3D%22) | 1593419 |
| complete workflow 2 (creator account) | C → A | [`2TExmuHw09…`](https://rpc.onyx.testnets.gno.land/tx?hash=%222TExmuHw09IIbBHUQYFfyg8V8iRBTghUNeFFrp9eq2g%3D%22) | 1593433 |

## Demo video storyboard (about 2.5 minutes)

| # | time | screen | voice-over |
| --- | --- | --- | --- |
| 1 | 0:00 | Landing page | "Sign-offs usually live in one system that one admin controls. manyhands splits them across three gno.land realms that don't trust each other." |
| 2 | 0:15 | Landing, the three realm cards → gnoweb registry page | "Registry, verification, completion. Three separate realms, each with its own state." |
| 3 | 0:30 | Connect Adena → Create; fill in title, description and a verifier address; sign | "I create a workflow and name who must verify it." |
| 4 | 0:45 | Pending notice → workflow page, "Awaiting verification", tx hash | "Nothing shows as done until the block confirms it. Here's the hash." |
| 5 | 0:55 | Click **Send it anyway** on Completion → "Rejected by the realm" | "The UI would block this, but I send it anyway. Realm C refuses: not approved yet. The rule lives on-chain, not in the page." |
| 6 | 1:10 | Switch Adena to the verifier → Verify queue → Approve | "As the verifier I approve. Realm B records the decision and calls the registry in the same transaction." |
| 7 | 1:30 | Stage track moves to approved; B's tx link | "The registry only accepts that call because it came from realm B." |
| 8 | 1:40 | Switch back → Complete → completed; all three tx links | "The creator completes. Realm C records it once, and the registry closes it." |
| 9 | 1:55 | Open a tx link in the RPC → gnoweb Render pages | "Every step can be inspected independently on the chain." |
| 10 | 2:05 | Editor: `requireCaller` in registry.gno, attacker test in manyhands.txtar | "We tested it: a deployed attacker realm trying to forge an approval is refused." |
| 11 | 2:20 | Dashboard and activity | "Independent realms, one shared outcome." |
