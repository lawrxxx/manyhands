# Architecture

manyhands pays out grant milestones from escrow. It is three independent gno.land realms and one pure package. In the code, a milestone is a "workflow": creator = funder, verifier = reviewer, plus a grantee and an escrowed amount. Each realm
owns its own state and enforces its own rules. The realms reach each other
through real cross-realm calls.

```
                         user (Adena wallet)
            ┌──────────────────┼───────────────────────┐
            │ Create           │ Approve / Reject      │ Complete
            ▼                  ▼                       ▼
 ┌────────────────────┐  ┌─────────────────────┐  ┌────────────────────┐
 │ realm A · registry │  │ realm B · verif.    │  │ realm C · complet. │
 │                    │  │                     │  │                    │
 │ workflows[]        │◄─┤ decisions{id}       │  │ completions{id}    │
 │ events[]           │  │                     │  │                    │
 │ status machine     │  │ reads A: Exists,    │  │ reads A: Exists,   │
 │                    │  │ StatusOf, VerifierOf│  │ StatusOf, GranteeOf│
 │ RecordVerification │◄─┼─ cross call ────────┘  │ reads B: IsApproved│
 │  (only B may call) │  │                        │                    │
 │ RecordCompletion   │◄─┼─────────── cross call ─┤                    │
 │  (only C may call) │  │                        │                    │
 └─────────┬──────────┘  └──────────┬─────────────┘  └─────────┬────────┘
           └────────────── import ──┴──────────────────────────┘
                          p/manyhands/flow
             statuses, allowed transitions, input validation
```

## Packages

| path (before namespacing) | kind | owns |
| --- | --- | --- |
| `gno.land/p/manyhands/flow` | pure package | status constants, `CanTransition`, title/text validation, `FormatID` |
| `gno.land/r/manyhands/registry` | realm A | the list of workflows, their status, and an event log |
| `gno.land/r/manyhands/verification` | realm B | one approve/reject decision per workflow |
| `gno.land/r/manyhands/completion` | realm C | one completion record per workflow |

Realm A also exposes `Reclaim(id)`: the funder takes the grant back once the
review deadline has passed with no decision (status `reclaimed`).

On Onyx these paths are deployed under the deployer's address,
`gno.land/{p,r}/<g1addr>/manyhands/v3/...`. `scripts/build.sh` rewrites them.

## Status machine

```
Create ──► awaiting_verification ──► approved ──► completed
                      │
                      └────────────► rejected   (terminal)
```

`flow.CanTransition` is the single definition of these edges. The registry
asserts it on every status change, so neither B nor C can push a workflow
along an edge that does not exist.

## Who may do what

| action | function | checked by | rule |
| --- | --- | --- | --- |
| fund | `registry.Create(title, description, grantee, verifier)` + send | A | valid input; direct user call; one ugnot coin ≥ 0.001 GNOT held in escrow; the caller becomes the funder |
| approve / reject | `verification.Approve(id, note)` / `Reject(id, reason)` | B | workflow exists, is awaiting verification, has no decision yet, caller is the assigned verifier; a reason is required to reject |
| move status after a decision | `registry.RecordVerification` | A | caller must be **realm B** (`cur.Previous().PkgPath()`), the transition must be valid, the verifier must match; a rejection refunds the funder |
| claim payout | `completion.Complete(id)` | C | workflow exists, B approved it, A says approved, not already completed, caller is the grantee; A then sends the grant to the grantee |
| move status after completion | `registry.RecordCompletion` | A | caller must be **realm C**, transition `approved → completed` |

The rules are layered on purpose. Even if realm C had a bug, the registry would
still refuse `completed` for a workflow that is not `approved`. And no user or
other realm can call A's record functions: the integration test deploys an
attacker realm that tries and is refused.

## Atomicity

Each user action is one transaction. When B approves, it writes its decision
and then calls A within the same transaction. If A panics, the whole
transaction aborts and B's decision is not stored either. The integration test
proves this with a `MsgRun` that approves and then panics; afterwards
`HasDecision` is still false.

Separate user actions (create, then verify, then complete) are separate
transactions and are **not** atomic together. They don't need to be: each step
checks the state that the previous step left behind.

## Reads

Each realm exposes JSON getters (`registry.WorkflowJSON`, `ListJSON`,
`EventsJSON`, `StatsJSON`, `verification.DecisionJSON`,
`completion.CompletionJSON`) and a markdown `Render` for gnoweb. The web app
reads them with `abci_query` path `vm/qeval_json`.

A transaction hash is not stored in the realms; a realm cannot know its own
tx hash. For each activity entry the app takes the block height, looks up
`block_results` for the matching event (`WorkflowCreated`,
`WorkflowVerified`, `WorkflowCompleted`) emitted by the registry, and hashes
the transaction bytes at that index (`base64(sha256(tx))`).

## Web app

```
browser ── Adena (window.adena.DoContract) ──► gno.land RPC   (writes, signed by the user)
   │
   └── /api/rpc (Next.js route, read-only allowlist) ──► gno.land RPC   (reads)
```

- `web/src/lib/rpc.ts`: queries and tx lookup.
- `web/src/lib/manyhands.ts`: typed readers for the realms.
- `web/src/lib/wallet.ts`: connects Adena, switches or adds the network, sends
  `/vm.m_call`, and resolves only once the node returns the tx in a block.
- `web/src/lib/hooks.ts`: SWR polling every 8s, and the tx phase machine
  (signing → confirming → success | error).

The `/api/rpc` proxy forwards only `abci_query`, `block`, `block_results`, `tx`
and `status`. It exists so the browser does not depend on the RPC's CORS
settings.
