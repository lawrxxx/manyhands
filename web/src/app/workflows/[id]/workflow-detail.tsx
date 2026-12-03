"use client";

import Link from "next/link";
import { use, useState } from "react";
import { useSWRConfig } from "swr";
import { ActivityRows } from "@/components/lists";
import { Timeline } from "@/components/stage-track";
import { ActivityTx, TxNotice } from "@/components/tx";
import { Button, Card, Disclosure, EmptyState, ErrorNote, Skeleton, StatusBadge, cx, shortAddr } from "@/components/ui";
import { ConnectButton } from "@/components/site-header";
import { useWallet } from "@/components/wallet-provider";
import { config, gnowebLink, realms } from "@/lib/config";
import { useActivity, useCompletion, useDecision, useTx, useWorkflow } from "@/lib/hooks";
import { formatGnot, type Activity, type Workflow } from "@/lib/manyhands";
import { callRealm } from "@/lib/wallet";

type Tx = ReturnType<typeof useTx>;

export function WorkflowDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = use(params);
  const id = /^\d+$/.test(raw) ? Number(raw) : 0;
  const wf = useWorkflow(id);
  const activity = useActivity(id, 20);
  // Lives here, not in the action panel, so the confirmation stays visible
  // after the chain state changes and the panel's content is replaced.
  const tx = useTx();

  if (id < 1) return <EmptyState title="Not a milestone">Milestone numbers are positive whole numbers.</EmptyState>;
  if (wf.error) return <ErrorNote error={wf.error} />;
  if (wf.data === undefined)
    return (
      <div className="space-y-6">
        <Skeleton className="w-24" />
        <Skeleton className="h-12 w-2/3" />
      </div>
    );
  if (wf.data === null)
    return (
      <EmptyState title={`Milestone ${id} doesn't exist`}>
        There&apos;s no record of it on the network.{" "}
        <Link href="/dashboard" className="underline">
          Back to the dashboard
        </Link>
        .
      </EmptyState>
    );

  const w = wf.data;
  const find = (kind: Activity["kind"]) => activity.data?.find((a) => a.kind === kind);

  return (
    <div>
      <Link href="/dashboard" className="inline-flex min-h-10 items-center text-sm text-ink-soft hover:text-forest">
        ← Dashboard
      </Link>
      <header className="mt-2 mb-8">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <StatusBadge status={w.status} />
          <span className="font-mono text-xs text-muted">{w.ref}</span>
        </div>
        <h1 className="max-w-3xl font-serif text-[34px] leading-[1.08] tracking-tight break-words text-forest md:text-5xl">
          {w.title}
        </h1>
        {w.description && (
          <p className="mt-4 max-w-2xl text-[16px] leading-relaxed break-words text-ink-soft">{w.description}</p>
        )}
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px] lg:items-start">
        <div className="min-w-0 space-y-6">
          <AmountCard w={w} />
          <NextStep w={w} tx={tx} />
          <People w={w} />
        </div>
        <div className="min-w-0 space-y-6">
          <Card className="p-6">
            <h2 className="mb-5 font-serif text-2xl text-forest">Progress</h2>
            <Timeline status={w.status} />
          </Card>
        </div>
      </div>

      <section className="mt-12">
        <h2 className="mb-4 font-serif text-2xl text-forest">Payment history</h2>
        <ActivityRows items={activity.data} showWorkflow={false} />
      </section>

      <DeveloperDetails w={w} find={find} tx={tx} />
    </div>
  );
}

const SETTLEMENT: Record<Workflow["settlement"], { label: string; note: string }> = {
  "": { label: "Held safely", note: "Released only when the work is approved, or refunded if it's rejected." },
  paid: { label: "Paid to the grantee", note: "The grantee received the full amount." },
  refunded: { label: "Refunded to the funder", note: "The work was rejected, so the full amount went back." },
};

function AmountCard({ w }: { w: Workflow }) {
  const s = SETTLEMENT[w.settlement];
  return (
    <div
      className={cx(
        "rounded-2xl p-6",
        w.settlement === "refunded" ? "bg-plum text-butter" : "bg-forest text-butter",
      )}
    >
      <p className="text-sm text-butter/75">Grant</p>
      <p className="mt-1 font-serif text-[44px] leading-none tabular-nums md:text-[56px]">{formatGnot(w.amount)}</p>
      <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-butter/10 px-3 py-1 text-sm">
        <span
          className={cx("size-2 rounded-full", w.settlement === "" ? "bg-lime" : w.settlement === "paid" ? "bg-emerald" : "bg-orange")}
          aria-hidden
        />
        {s.label}
      </p>
      <p className="mt-2 text-sm text-butter/70">{s.note}</p>
    </div>
  );
}

function People({ w }: { w: Workflow }) {
  const { address } = useWallet();
  const rows = [
    { role: "Funder", what: "Deposited the grant.", addr: w.creator },
    { role: "Grantee", what: "Does the work and receives the payment.", addr: w.grantee },
    { role: "Reviewer", what: "Approves or rejects the work.", addr: w.verifier },
  ];
  return (
    <Card className="p-6">
      <h2 className="mb-2 font-serif text-2xl text-forest">People</h2>
      <ul className="divide-y divide-line">
        {rows.map((r) => (
          <li key={r.role} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium text-forest">
                {r.role}
                {address === r.addr && (
                  <span className="ml-2 rounded-full bg-lime px-2 py-0.5 text-[11px] font-semibold">you</span>
                )}
              </p>
              <p className="text-sm text-muted">{r.what}</p>
            </div>
            <span className="font-mono text-[13px] text-ink-soft" title={r.addr}>
              {shortAddr(r.addr)}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/**
 * The one action panel. It only offers an action to the wallet that is
 * allowed to take it: the reviewer while awaiting review, the grantee once
 * approved. Everyone else sees what the milestone is waiting for.
 */
function NextStep({ w, tx }: { w: Workflow; tx: Tx }) {
  const { address } = useWallet();
  const decision = useDecision(w.id);
  const d = decision.data;

  let body: React.ReactNode;
  if (w.status === "awaiting_verification") {
    body =
      address === w.verifier ? (
        <ReviewActions w={w} tx={tx} />
      ) : (
        <Waiting
          title="Waiting for the reviewer"
          text={`The reviewer (${shortAddr(w.verifier)}) needs to approve or reject the work. The grant stays held until then.`}
          connectHint={!address ? "Are you the reviewer? Connect your wallet to review." : undefined}
        />
      );
  } else if (w.status === "approved") {
    body =
      address === w.grantee ? (
        <ClaimActions w={w} tx={tx} />
      ) : (
        <Waiting
          title="Approved — waiting for the grantee to claim"
          text={`The work was approved. Only the grantee (${shortAddr(w.grantee)}) can claim the ${formatGnot(w.amount)} payment.`}
          connectHint={!address ? "Are you the grantee? Connect your wallet to claim." : undefined}
        />
      );
  } else if (w.status === "completed") {
    body = <Closed title="Paid" text={`The grantee received ${formatGnot(w.amount)}. This milestone is complete.`} />;
  } else {
    body = (
      <Closed
        title="Rejected and refunded"
        text={`The reviewer rejected the work${d?.note ? `: “${d.note}”` : "."} The full grant went back to the funder.`}
      />
    );
  }

  return (
    <Card className="border-2 border-forest/15 p-6">
      <h2 className="mb-3 font-serif text-2xl text-forest">Next step</h2>
      {body}
      {d?.approved && d.note && w.status !== "rejected" && (
        <p className="mt-3 text-sm text-ink-soft">Reviewer&apos;s note: “{d.note}”</p>
      )}
      {tx.state.phase !== "idle" && (
        <div className="mt-4">
          <TxNotice state={tx.state} onDismiss={tx.reset} />
        </div>
      )}
    </Card>
  );
}

function Waiting({ title, text, connectHint }: { title: string; text: string; connectHint?: string }) {
  return (
    <div>
      <p className="font-medium text-forest">{title}</p>
      <p className="mt-1 text-[15px] text-ink-soft">{text}</p>
      {connectHint && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <ConnectButton />
          <span className="text-sm text-muted">{connectHint}</span>
        </div>
      )}
    </div>
  );
}

function Closed({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <p className="font-medium text-forest">{title}</p>
      <p className="mt-1 text-[15px] text-ink-soft">{text}</p>
    </div>
  );
}

function ReviewActions({ w, tx }: { w: Workflow; tx: Tx }) {
  const { mutate } = useSWRConfig();
  const [note, setNote] = useState("");
  const [confirm, setConfirm] = useState<null | "approve" | "reject">(null);

  const send = (approve: boolean) =>
    tx.run(
      () => callRealm(realms.verification, approve ? "Approve" : "Reject", [String(w.id), note.trim()]),
      approve
        ? `Work approved. The grantee can now claim ${formatGnot(w.amount)}.`
        : `Work rejected. ${formatGnot(w.amount)} was refunded to the funder.`,
      () => mutate(() => true),
    );

  return (
    <div className="space-y-4">
      <p className="text-[15px] text-ink-soft">
        You&apos;re the reviewer. Check the work against the description above, then decide.
      </p>
      <div>
        <label htmlFor="note" className="mb-1.5 block text-sm font-medium text-forest">
          Note to the funder and grantee <span className="font-normal text-muted">· required to reject</span>
        </label>
        <input
          id="note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={280}
          placeholder="e.g. Delivered as described"
          className="h-12 w-full rounded-xl border border-line-strong bg-card px-4 text-base focus:border-forest focus:ring-2 focus:ring-lime focus:outline-none"
        />
      </div>

      {confirm === null ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button onClick={() => setConfirm("approve")} disabled={tx.busy} className="sm:flex-1">
            Approve work
          </Button>
          <Button
            variant="danger"
            onClick={() => setConfirm("reject")}
            disabled={tx.busy || note.trim() === ""}
            className="sm:flex-1"
            title={note.trim() === "" ? "Add a reason to reject" : undefined}
          >
            Reject work
          </Button>
        </div>
      ) : (
        <div className="rounded-xl border border-forest/20 bg-butter p-4">
          <p className="font-medium text-forest">
            {confirm === "approve" ? "Approve this work?" : "Reject this work?"}
          </p>
          <p className="mt-1 text-sm text-ink-soft">
            {confirm === "approve"
              ? `The grantee will be able to claim ${formatGnot(w.amount)}. This can't be undone.`
              : `${formatGnot(w.amount)} goes back to the funder right away. This can't be undone.`}{" "}
            You&apos;ll sign it in your wallet; a small network fee applies.
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Button
              variant={confirm === "approve" ? "primary" : "danger"}
              disabled={tx.busy}
              onClick={async () => {
                await send(confirm === "approve");
                setConfirm(null);
              }}
            >
              {tx.busy ? "Processing…" : confirm === "approve" ? "Yes, approve" : "Yes, reject and refund"}
            </Button>
            <Button variant="secondary" disabled={tx.busy} onClick={() => setConfirm(null)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function ClaimActions({ w, tx }: { w: Workflow; tx: Tx }) {
  const { mutate } = useSWRConfig();
  const send = () =>
    tx.run(
      () => callRealm(realms.completion, "Complete", [String(w.id)]),
      `${formatGnot(w.amount)} has been paid to your wallet.`,
      () => mutate(() => true),
    );
  return (
    <div className="space-y-4">
      <p className="text-[15px] text-ink-soft">
        Your work was approved. Claim the payment to receive {formatGnot(w.amount)} in this wallet. You can only claim
        once.
      </p>
      <Button onClick={send} disabled={tx.busy} className="w-full sm:w-auto">
        {tx.busy ? "Processing…" : `Claim ${formatGnot(w.amount)}`}
      </Button>
    </div>
  );
}

function DeveloperDetails({
  w,
  find,
  tx,
}: {
  w: Workflow;
  find: (k: Activity["kind"]) => Activity | undefined;
  tx: Tx;
}) {
  const { address } = useWallet();
  const { mutate } = useSWRConfig();
  const decision = useDecision(w.id);
  const completion = useCompletion(w.id);
  const created = find("created");
  const decided = find("approved") ?? find("rejected");
  const completed = find("completed");

  const rows: [string, React.ReactNode][] = [
    ["Network", `${config.chainName} (${config.chainId})`],
    ["Milestone id", `${w.id} · ${w.ref}`],
    ["Funded in block", `${w.createdAt}`],
    ["Funding reference", created ? <ActivityTx activity={created} /> : "—"],
    ["Review reference", decided ? <ActivityTx activity={decided} /> : decision.data === null ? "not reviewed yet" : "—"],
    ["Payment reference", completed ? <ActivityTx activity={completed} /> : completion.data === null ? "not claimed yet" : "—"],
  ];
  const paths: [string, string][] = [
    ["Registry (holds the grant)", realms.registry],
    ["Verification (reviewer's decision)", realms.verification],
    ["Completion (grantee's claim)", realms.completion],
  ];

  // Testing aid: send a call the rules forbid and watch the realm refuse it.
  // Kept out of the main panel so nobody is offered an action they can't take.
  const forbidden =
    address && w.status === "awaiting_verification" && address !== w.verifier
      ? { label: "Try to approve as a non-reviewer", run: () => callRealm(realms.verification, "Approve", [String(w.id), ""]) }
      : address && (w.status === "awaiting_verification" || (w.status === "approved" && address !== w.grantee))
        ? { label: "Try to claim without permission", run: () => callRealm(realms.completion, "Complete", [String(w.id)]) }
        : null;

  return (
    <Disclosure summary="Developer details" className="mt-12">
      <div className="space-y-5 rounded-2xl border border-line bg-card p-5 text-sm">
        <dl className="divide-y divide-line">
          {rows.map(([k, v]) => (
            <div key={k} className="flex flex-col gap-0.5 py-2 sm:flex-row sm:justify-between sm:gap-6">
              <dt className="text-muted">{k}</dt>
              <dd className="min-w-0 break-all sm:text-right">{v}</dd>
            </div>
          ))}
        </dl>
        <ul className="space-y-1 font-mono text-xs break-all">
          {paths.map(([label, path]) => (
            <li key={path}>
              <span className="font-sans text-muted">{label}: </span>
              <a href={gnowebLink(path)} target="_blank" rel="noreferrer" className="text-forest underline">
                {path}
              </a>
            </li>
          ))}
        </ul>
        {forbidden && (
          <div className="rounded-xl border border-dashed border-line-strong p-3 text-xs text-muted">
            The rules are enforced by the network, not this page. {forbidden.label}:{" "}
            <button
              onClick={() => tx.run(forbidden.run, "Unexpectedly accepted.", () => mutate(() => true))}
              disabled={tx.busy}
              className="min-h-8 text-forest underline underline-offset-2 disabled:text-muted"
            >
              Send it anyway
            </button>{" "}
            and watch it be refused. The result appears under Next step.
          </div>
        )}
      </div>
    </Disclosure>
  );
}
