# manyhands

**independent realms. one shared outcome.**

**Live app:** https://manyhands-web.vercel.app · on gno.land Onyx testnet (`onyx-1`)

**Grant milestone payouts on gno.land.** A funder locks a grant in escrow, a
reviewer approves the work, and the grantee claims the payout. Each step lives
in its own realm:

- the registry (A) records the milestone and holds the money,
- the verification realm (B) records the reviewer's decision,
- the completion realm (C) lets the grantee claim it.

No single party, and no single realm, can release the money alone. The
registry pays out or refunds only when realm B or C tells it to, through real
cross-realm calls, in the same transaction as the status change.

![Milestone page: the grant is held until review, with the review deadline shown](docs/screenshots/03-awaiting-review.png)

## How it works

```
funder ──Create + 5 GNOT──► A registry (escrow) ◄──RecordVerification── B verification ◄──Approve/Reject── reviewer
                               │      ▲                 (reject → A refunds the funder)
                               │      └──RecordCompletion── C completion ◄──Complete── grantee
                               └── pays the grantee ◄──────┘ (checks B approved, A approved, not paid yet)
```

- **Fund** (A, `registry.Create`): validates input and takes the grant from
  the call's send amount. It must be a direct user call, in ugnot, at least
  0.001 GNOT. Records the funder, grantee and reviewer.
- **Review** (B, `verification.Approve` / `Reject`): only the named reviewer,
  only once, only while the milestone is awaiting review. B then calls A,
  which checks the caller really is realm B. On a rejection, A refunds the
  funder in the same transaction.
- **Claim** (C, `completion.Complete`): only the grantee, only after approval,
  only once. C then calls A, which checks the caller really is realm C and
  sends the grant to the grantee.
- One transition table in `p/manyhands/flow` is checked on every status
  change. `registry.Holdings()` (the realm's actual bank balance) always
  equals `registry.Escrowed()`, and the dashboard shows both.

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Security model and
limitations: [docs/SECURITY.md](docs/SECURITY.md).

## Repository

```
gno/p/flow/            shared pure package: statuses, transitions, validation
gno/r/registry/        realm A
gno/r/verification/    realm B
gno/r/completion/      realm C
gno/r/scenarios/       filetests across all three realms
tests/integration/     txtar on a real in-memory node (incl. attacker realm, atomicity)
tests/e2e/             browser journey against a local chain
scripts/               build (namespacing), integration test, deploy
web/                   Next.js app
docs/                  architecture, security, development, deployment, submission
```

## Status

| | |
| --- | --- |
| Realms and cross-realm calls | done; tested with filetests and on a real node |
| Web app (Adena, live chain reads, tx refs) | done; 24-step e2e passes on local gnodev |
| Deploy script | done; tested against local gnodev |
| Onyx deployment | v3 (escrow, review deadline, reclaim) deployed under `g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/v3`; smoke-tested with real txs. Hashes in [docs/SUBMISSION.md](docs/SUBMISSION.md) |
| Vercel | live at https://manyhands-web.vercel.app |

## Run it

Gno tests (requires gno v1.8.1):

```bash
cd gno && gno test ./...
```

Integration test on a real node:

```bash
GNOROOT=~/src/gno scripts/test-integration.sh
```

Local chain and app: see [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

Deploy to Onyx and Vercel: see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Screenshots

Live on onyx-1: [registry on gnoweb](https://onyx.testnets.gno.land/r/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/v3/registry)


From the e2e run against a local gnodev chain (`chain-id dev`); the data is
real local transactions, not Onyx.

| | |
| --- | --- |
| ![Landing](docs/screenshots/01-landing.png) | ![Create](docs/screenshots/02-create.png) |
| ![Approved](docs/screenshots/04-approved.png) | ![Completed](docs/screenshots/05-completed.png) |
| ![Verify queue](docs/screenshots/06-verify-queue.png) | ![Dashboard](docs/screenshots/07-dashboard.png) |
| ![Activity](docs/screenshots/08-activity.png) | ![Mobile](docs/screenshots/09-mobile-detail.png) |

## Limitations

Participants are addresses; nobody's real-world identity is checked.
"Approved" means the named reviewer signed an approval, not that any
off-chain deliverable was checked. Each grant has a review deadline
(1 to 365 days); if the reviewer has not decided by then, the funder can take
the grant back. All milestone data is public. Details are in
[docs/SECURITY.md](docs/SECURITY.md).
