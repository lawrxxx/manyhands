# DoraHacks BUIDL text (paste-ready)

**Name:** manyhands

**Tagline:** independent realms. one shared outcome.

## Links (put every one of these in the BUIDL)

- Live app: https://manyhands-web.vercel.app
- Repository: https://github.com/lawrxxx/manyhands
- Registry realm (A): https://onyx.testnets.gno.land/r/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/v3/registry
- Verification realm (B): https://onyx.testnets.gno.land/r/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/v3/verification
- Completion realm (C): https://onyx.testnets.gno.land/r/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/v3/completion
- Shared package: https://onyx.testnets.gno.land/p/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/v3/flow
- Demo video: <add link>

## Description

Grant programs pay in milestones, but the payout usually runs through one admin
or one multisig, who can pay early, pay twice or not pay at all.

manyhands splits a milestone grant across three gno.land realms that don't
trust each other:

- **Registry (A)** holds the grant in escrow in its own realm address and owns
  the milestone's status. It moves money only when the right realm asks.
- **Verification (B)** lets only the named reviewer approve or reject. A
  rejection refunds the funder in the same transaction.
- **Completion (C)** lets only the grantee claim an approved milestone, exactly
  once. The registry pays the grantee in the same transaction.

The registry checks the calling realm with gno's interrealm `cur.Previous()`,
so a user or a third-party realm can't forge an approval or a payout. Every
status change goes through one shared transition table (`p/flow`). A panic in
any realm reverts the whole step, coins included. If the reviewer goes silent,
the funder can reclaim after a deadline. Anyone can check that the registry's
bank balance equals the grants it holds.

## Proof it works

- Deployed on onyx-1 (gno v1.8.1); all four packages **passed GPAS**.
- Real testnet run: fund, approve, claim (1 GNOT paid), fund, reject (1 GNOT
  refunded). Transaction hashes in docs/SUBMISSION.md.
- Integration test on a real in-memory node: escrow against bank balances, a
  deployed attacker realm refused, and an atomicity check.

**Built with:** gno interrealm (`cross`, `realm`), Next.js, Adena.
