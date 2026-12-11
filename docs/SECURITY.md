# Security model and limitations

## What is enforced on-chain

All rules live in the realms; the web app's checks only give quick feedback.
Every one of the following is covered by `gno/r/scenarios/z1_rules_filetest.gno`
and `tests/integration/manyhands.txtar`:

- A workflow can't be completed before realm B approves it.
- A workflow can't be completed twice.
- A workflow can't be verified twice, or once it is rejected or completed.
- An unknown workflow id can't be verified or completed.
- Only the verifier named at creation can approve or reject.
- Only the grantee can complete (claim).
- Only the funder can reclaim, only while the milestone awaits review, and only
  after its review deadline has passed.
- Only realm B can change a status to approved or rejected, and only realm C can
  change it to completed. The registry checks `cur.Previous().PkgPath()`. Users
  and other realms are refused, including a deployed attacker realm in the
  integration test.
- Every status change must be an edge in `flow.CanTransition`.
- Titles, descriptions and notes are length-checked and may not contain
  control characters.
- A panic anywhere in a transaction reverts every realm it touched in that
  transaction.

## Escrow

- `registry.Create` takes the grant from the call's send amount
  (`unsafe.OriginSend`). It requires `runtime.AssertOriginCall()` and
  `cur.Previous().IsUserCall()`, so the deposit can't be claimed by an
  intermediate realm or a `maketx run` script that reuses the send envelope.
  It accepts exactly one coin, in ugnot, of at least 0.001 GNOT.
- Coins leave the registry only in `release`, which only `RecordVerification`
  (refund to the funder on rejection) and `RecordCompletion` (pay the grantee)
  call. Each of those requires its caller to be realm B or C. Each milestone
  can be settled once (`Settlement`), and the status machine allows only one
  terminal state.
- `Holdings()` (the bank balance) is checked against `Escrowed()` (the
  bookkeeping) in the tests and shown on the dashboard.

## Limitations

**Identity is an address, nothing more.** "Creator" and "verifier" are gno.land
addresses. manyhands doesn't know who controls an address, and it doesn't
link addresses to people, organisations or roles. A creator can name any
address as verifier, including their own; the app allows this so one person
can demo the flow with one wallet. A deployment that needs separation of duties
should reject `verifier == creator` in `registry.Create`.

**Verification is a signature, not a check of the real world.** Realm B records
that the assigned address approved or rejected. It doesn't verify any
off-chain fact, document or delivery. What "approved" means is agreed between
the people involved, outside the chain.

**Everything is public.** Titles, descriptions, notes and addresses are stored in
realm state, which anyone can read. Don't put private data in a workflow.

**Review deadline, no reassignment.** Each grant sets a review deadline of 1 to
365 days. If the reviewer has not decided by then, the funder can call
`Reclaim` and the full grant returns to them. Before the deadline nobody can
cancel. The deadline does not stop the reviewer: until the funder actually
reclaims, a late approval or rejection is still accepted, and whichever
transaction lands first wins. A reviewer can't be changed. Once approved, a grant can no longer be
reclaimed; it waits for the grantee to claim.

**Self-dealing is allowed.** Nothing stops one address being funder, reviewer
and grantee. The create form warns about it; the chain does not refuse it.

**Rendered text is escaped.** Titles, descriptions and notes are passed through
`flow.MarkdownEscape` before realm `Render` output, so they can't inject links
or formatting into gnoweb.

**Testing note.** In gno filetests, `testing.SetRealm` inside closures doesn't
change the caller, so "wrong user" checks (reclaim by a non-funder, etc.) are
covered by the txtar integration test on a real node instead.

**Realm paths are fixed at build time.** The registry trusts the B and C paths
compiled into it by `scripts/build.sh`. Deploying a different B or C requires a
new registry.

**Unbounded lists.** The workflow and event lists grow without limit. The read
functions page and cap at 50 items per call, but a high-volume deployment
would want an AVL tree for state.

## Web app

- The `/api/rpc` proxy forwards only `abci_query`, `block`, `block_results`,
  `tx` and `status`. `abci_query` is further limited to `vm/qeval_json` reads
  of the manyhands JSON query functions on this deployment; anything else
  gets 400 "query not allowed".
- Actions are only shown to the account allowed to take them. A send that the
  network hasn't confirmed yet is shown as "Still processing", never as done.

- No keys or secrets are in the frontend. Transactions are signed in the user's
  Adena wallet. Only `NEXT_PUBLIC_*` configuration (chain id, RPC URL,
  namespace) is shipped to the browser.
- The app shows a result as done only after the node returns the transaction
  in a block. A transaction refused in simulation has no hash, and the app
  shows none.
- `tests/e2e/wallet-shim.js` replaces Adena with local `gnokey` test keys. It's
  test-only, is injected only by the Playwright script, and is never imported
  by the app.
