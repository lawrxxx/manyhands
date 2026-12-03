# manyhands

**independent realms. one shared outcome.**

**Live app:** https://manyhands-web.vercel.app · on gno.land Onyx testnet (`onyx-1`)

manyhands is a gno.land dApp where a workflow passes through three independent
realms. The registry (A) records it, the verification realm (B) approves or
rejects it, and the completion realm (C) closes it. Each realm owns its own
state and rules, and they talk through real cross-realm calls. The registry
accepts a status change only from the realm that owns that step.

![Workflow page: realm C refuses to complete a workflow that realm B has not approved](docs/screenshots/03-rejected-before-approval.png)

## How it works

```
user ──Create──► A registry ◄──RecordVerification── B verification ◄──Approve/Reject── verifier
                    ▲
                    └──RecordCompletion── C completion ◄──Complete── creator
                                          (checks B approved, A approved, not done yet)
```

- **Create** (A): validates input, records the creator and the assigned
  verifier, and sets the status to `awaiting_verification`.
- **Approve / Reject** (B): only the assigned verifier, only once, only while
  the workflow is awaiting. B then calls A, which checks that the caller really
  is realm B.
- **Complete** (C): only the creator, only after approval, only once. C then
  calls A, which checks that the caller really is realm C.
- One transition table in `p/manyhands/flow` is checked on every status change.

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
| Web app (Adena, live chain reads, tx refs) | done; 18-step e2e passes on local gnodev |
| Deploy script | done; tested against local gnodev |
| Onyx deployment | deployed under `g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva`; smoke-tested with real txs, and with two Adena accounts in the live app. Hashes in [docs/SUBMISSION.md](docs/SUBMISSION.md) |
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

Live on onyx-1: [registry on gnoweb](https://onyx.testnets.gno.land/r/g18s9gxc7e3dfdndcdygcyusguslh7d8hy9d5yva/manyhands/registry)

![Workflow 1 completed on onyx-1](docs/screenshots/10-onyx-completed.png)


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
"Verified" means the assigned address signed an approval, not that any
off-chain fact was checked. All workflow data is public. Details are in
[docs/SECURITY.md](docs/SECURITY.md).
