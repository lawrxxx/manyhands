"use client";

import Link from "next/link";
import { use, useState } from "react";
import { useSWRConfig } from "swr";
import { ActivityRows } from "@/components/lists";
import { StageTrack, stageStates } from "@/components/stage-track";
import { ActivityTx, TxNotice } from "@/components/tx";
import { Address, Button, Card, EmptyState, ErrorNote, Eyebrow, Skeleton, StatusBadge, cx } from "@/components/ui";
import { ConnectButton } from "@/components/site-header";
import { useWallet } from "@/components/wallet-provider";
import { gnowebLink, realms } from "@/lib/config";
import { useActivity, useCompletion, useDecision, useTx, useWorkflow } from "@/lib/hooks";
import type { Activity, Workflow } from "@/lib/manyhands";
import { callRealm } from "@/lib/wallet";

export function WorkflowDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = use(params);
  const id = /^\d+$/.test(raw) ? Number(raw) : 0;
  const wf = useWorkflow(id);
  const activity = useActivity(id, 20);

  if (id < 1) return <EmptyState title="Not a workflow id">Workflow ids are positive numbers.</EmptyState>;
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
      <EmptyState title={`Workflow ${id} does not exist`}>
        The registry realm has no record of it. <Link href="/dashboard" className="underline">Back to the dashboard</Link>.
      </EmptyState>
    );

  const w = wf.data;
  const find = (kind: Activity["kind"]) => activity.data?.find((a) => a.kind === kind);

  return (
    <div className="space-y-12">
      <header className="border-b border-line pb-8">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <span className="font-mono text-sm text-muted">{w.ref}</span>
          <StatusBadge status={w.status} />
        </div>
        <h1 className="max-w-3xl font-serif text-4xl leading-tight tracking-tight md:text-5xl">{w.title}</h1>
        {w.description && <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-ink-soft">{w.description}</p>}
        <dl className="mt-8 grid grid-cols-2 gap-x-8 gap-y-4 text-sm md:grid-cols-4">
          <Meta label="Workflow id">
            <span className="font-mono">{w.id}</span>
          </Meta>
          <Meta label="Creator">
            <YouAddress value={w.creator} />
          </Meta>
          <Meta label="Verifier">
            <YouAddress value={w.verifier} />
          </Meta>
          <Meta label="Created">block {w.createdAt}</Meta>
        </dl>
      </header>

      <section>
        <Eyebrow className="mb-5">Progress across the three realms</Eyebrow>
        <StageTrack status={w.status} />
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <RegistryStage w={w} created={find("created")} />
        <VerificationStage w={w} decided={find("approved") ?? find("rejected")} />
        <CompletionStage w={w} completed={find("completed")} />
      </section>

      <section>
        <Eyebrow className="mb-4">History of this workflow</Eyebrow>
        <ActivityRows items={activity.data} showWorkflow={false} />
      </section>
    </div>
  );
}

function Meta({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}

function YouAddress({ value }: { value: string }) {
  const { address } = useWallet();
  return <Address value={value} you={address} />;
}

function StageCard({
  letter,
  name,
  path,
  state,
  children,
}: {
  letter: string;
  name: string;
  path: string;
  state: ReturnType<typeof stageStates>[number];
  children: React.ReactNode;
}) {
  return (
    <Card
      className={cx(
        "flex flex-col p-6",
        state === "current" && "border-ink",
        (state === "waiting" || state === "blocked") && "bg-paper",
      )}
    >
      <div className="flex items-baseline justify-between">
        <Eyebrow>Realm {letter}</Eyebrow>
        <a
          href={gnowebLink(path)}
          target="_blank"
          rel="noreferrer"
          className="text-[11px] text-muted hover:text-accent"
          title={path}
        >
          view realm ↗
        </a>
      </div>
      <h2 className="mt-2 font-serif text-2xl">{name}</h2>
      <div className="mt-4 flex flex-1 flex-col text-sm">{children}</div>
    </Card>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-line py-2 first:border-t-0">
      <span className="text-muted">{label}</span>
      <span className="text-right">{children}</span>
    </div>
  );
}

function RegistryStage({ w, created }: { w: Workflow; created?: Activity }) {
  return (
    <StageCard letter="A" name="Registry" path={realms.registry} state="done">
      <p className="mb-3 text-ink-soft">Recorded the workflow and holds its status.</p>
      <Row label="Status">
        <StatusBadge status={w.status} />
      </Row>
      <Row label="Block">{w.createdAt}</Row>
      <Row label="Transaction">{created ? <ActivityTx activity={created} /> : <Skeleton className="w-20" />}</Row>
    </StageCard>
  );
}

function VerificationStage({ w, decided }: { w: Workflow; decided?: Activity }) {
  const decision = useDecision(w.id);
  const state = stageStates(w.status)[1];
  const d = decision.data;

  return (
    <StageCard letter="B" name="Verification" path={realms.verification} state={state}>
      {d ? (
        <>
          <p className={cx("mb-3 font-medium", d.approved ? "text-ok" : "text-bad")}>
            {d.approved ? "Approved" : "Rejected"} by the assigned verifier.
          </p>
          <Row label="Verifier">
            <YouAddress value={d.verifier} />
          </Row>
          {d.note && (
            <Row label={d.approved ? "Note" : "Reason"}>
              <span className="text-ink-soft">“{d.note}”</span>
            </Row>
          )}
          <Row label="Block">{d.height}</Row>
          <Row label="Transaction">{decided ? <ActivityTx activity={decided} /> : <Skeleton className="w-20" />}</Row>
        </>
      ) : decision.data === null ? (
        <VerifyActions w={w} />
      ) : (
        <Skeleton className="w-full" />
      )}
    </StageCard>
  );
}

function VerifyActions({ w }: { w: Workflow }) {
  const { address } = useWallet();
  const { mutate } = useSWRConfig();
  const tx = useTx();
  const [note, setNote] = useState("");
  const isVerifier = address === w.verifier;

  const send = (approve: boolean) =>
    tx.run(
      () => callRealm(realms.verification, approve ? "Approve" : "Reject", [String(w.id), note.trim()]),
      approve
        ? "Approved. Realm B recorded the decision and realm A moved the workflow to approved."
        : "Rejected. Realm B recorded the decision and realm A moved the workflow to rejected.",
      () => mutate(() => true),
    );

  return (
    <>
      <p className="mb-4 text-ink-soft">
        Waiting for <YouAddress value={w.verifier} /> to approve or reject.
      </p>
      {!address ? (
        <ConnectButton />
      ) : isVerifier ? (
        <div className="mt-auto space-y-3">
          <label htmlFor="note" className="block text-xs text-muted">
            Note (required to reject)
          </label>
          <input
            id="note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={280}
            placeholder="Optional note, or the reason for rejecting"
            className="h-10 w-full rounded-md border border-line-strong bg-card px-3 text-sm focus:border-ink focus:outline-none"
          />
          <div className="flex gap-2">
            <Button onClick={() => send(true)} disabled={tx.busy} className="flex-1">
              Approve
            </Button>
            <Button
              variant="danger"
              onClick={() => send(false)}
              disabled={tx.busy || note.trim() === ""}
              className="flex-1"
              title={note.trim() === "" ? "Add a reason to reject" : undefined}
            >
              Reject
            </Button>
          </div>
        </div>
      ) : (
        <TryAnyway
          busy={tx.busy}
          explanation="You are not the assigned verifier, so realm B will refuse your decision."
          onTry={() => send(true)}
        />
      )}
      <div className="mt-3">
        <TxNotice state={tx.state} onDismiss={tx.reset} />
      </div>
    </>
  );
}

function CompletionStage({ w, completed }: { w: Workflow; completed?: Activity }) {
  const completion = useCompletion(w.id);
  const state = stageStates(w.status)[2];
  const c = completion.data;
  return (
    <StageCard letter="C" name="Completion" path={realms.completion} state={state}>
      {c ? (
        <>
          <p className="mb-3 font-medium">Completed. This cannot happen twice.</p>
          <Row label="Completed by">
            <YouAddress value={c.completedBy} />
          </Row>
          <Row label="Block">{c.height}</Row>
          <Row label="Transaction">{completed ? <ActivityTx activity={completed} /> : <Skeleton className="w-20" />}</Row>
        </>
      ) : completion.data === null ? (
        <CompleteActions w={w} />
      ) : (
        <Skeleton className="w-full" />
      )}
    </StageCard>
  );
}

function CompleteActions({ w }: { w: Workflow }) {
  const { address } = useWallet();
  const { mutate } = useSWRConfig();
  const tx = useTx();
  const isCreator = address === w.creator;

  const send = () =>
    tx.run(
      () => callRealm(realms.completion, "Complete", [String(w.id)]),
      "Completed. Realm C recorded it and realm A moved the workflow to completed.",
      () => mutate(() => true),
    );

  const reason =
    w.status === "awaiting_verification"
      ? "Locked until realm B approves. Realm C will refuse to complete it before then."
      : w.status === "rejected"
        ? "Blocked: the verifier rejected this workflow, so realm C will never complete it."
        : !isCreator
          ? "Only the creator can complete it; realm C will refuse anyone else."
          : null;

  return (
    <>
      <p className="mb-4 text-ink-soft">
        {w.status === "approved" ? (
          <>
            Approved and ready. Waiting for <YouAddress value={w.creator} /> to complete it.
          </>
        ) : (
          reason
        )}
      </p>
      {!address ? (
        <ConnectButton />
      ) : reason === null ? (
        <Button onClick={send} disabled={tx.busy} className="mt-auto">
          Complete workflow
        </Button>
      ) : (
        <TryAnyway busy={tx.busy} explanation="The button is disabled here, but you can still send it." onTry={send} />
      )}
      <div className="mt-3">
        <TxNotice state={tx.state} onDismiss={tx.reset} />
      </div>
    </>
  );
}

/**
 * Lets someone submit a transaction the UI would normally block, to see the
 * realm itself reject it on-chain. Rules are enforced by gno, not this page.
 */
function TryAnyway({ busy, explanation, onTry }: { busy: boolean; explanation: string; onTry: () => void }) {
  return (
    <div className="mt-auto rounded-md border border-dashed border-line-strong p-3 text-xs text-muted">
      {explanation}{" "}
      <button onClick={onTry} disabled={busy} className="text-ink underline underline-offset-2 disabled:text-muted">
        Send it anyway
      </button>{" "}
      to watch the chain reject it.
    </div>
  );
}
