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

- Repository: _(add once public)_
- App: _(add once deployed to Vercel)_
- Realms on Onyx: _(add once deployed)_

## Transaction references (Onyx)

_Not deployed yet._ After running `scripts/deploy-onyx.sh` and the smoke test
in `docs/DEPLOYMENT.md`, fill in the table with real hashes:

| step | realm | tx hash | block |
| --- | --- | --- | --- |
| addpkg flow | p/flow | | |
| addpkg registry | A | | |
| addpkg verification | B | | |
| addpkg completion | C | | |
| create workflow | A | | |
| complete before approval (refused) | C | n/a: refused in simulation | |
| approve | B → A | | |
| complete | C → A | | |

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
