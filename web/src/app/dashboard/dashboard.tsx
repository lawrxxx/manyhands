"use client";

import Link from "next/link";
import { ActivityRows, WorkflowRows } from "@/components/lists";
import { ButtonLink, Card, Disclosure, EmptyState, ErrorNote, PageHeader, Skeleton, cx } from "@/components/ui";
import { useWallet } from "@/components/wallet-provider";
import { config, realms } from "@/lib/config";
import { useActivity, useStats, useWorkflows } from "@/lib/hooks";
import { formatGnot } from "@/lib/manyhands";

export function Dashboard() {
  const { address } = useWallet();
  const stats = useStats();
  const workflows = useWorkflows(50);
  const activity = useActivity(0, 10);
  const error = stats.error || workflows.error || activity.error;
  const s = stats.data;

  const metrics: { label: string; value?: number; note: string; href?: string; tone: string }[] = [
    { label: "Milestones funded", value: s?.total, note: "Grants deposited so far.", tone: "bg-card" },
    {
      label: "Waiting for review",
      value: s?.awaitingVerification,
      note: "The reviewer hasn't decided yet.",
      href: "/verify",
      tone: "bg-[#ffe9d9]",
    },
    {
      label: "Approved, ready for payment",
      value: s?.approved,
      note: "The grantee can claim these now.",
      href: "/complete",
      tone: "bg-lime/60",
    },
    { label: "Payments completed", value: s?.completed, note: "Paid to grantees.", tone: "bg-card" },
  ];

  const deposited = s ? s.escrowed + s.paidOut + s.refunded : undefined;
  const money: { label: string; value?: number; note: string; dot: string }[] = [
    { label: "Deposited", value: deposited, note: "Everything funders have put in.", dot: "bg-butter" },
    { label: "Still held", value: s?.escrowed, note: "Waiting for review or for the grantee to claim.", dot: "bg-lime" },
    { label: "Paid out", value: s?.paidOut, note: "Received by grantees.", dot: "bg-emerald" },
    { label: "Refunded", value: s?.refunded, note: "Returned to funders after a rejection.", dot: "bg-orange" },
  ];
  const backed = s ? s.holdings >= s.escrowed : undefined;

  const mine = address
    ? (workflows.data ?? []).filter(
        (w) =>
          (w.status === "awaiting_verification" && w.verifier === address) ||
          (w.status === "approved" && w.grantee === address),
      )
    : [];

  return (
    <>
      <PageHeader
        eyebrow="Dashboard"
        title="Your grants at a glance."
        actions={<ButtonLink href="/create">Fund a milestone</ButtonLink>}
      >
        Live from the network. Figures refresh every few seconds.
      </PageHeader>

      {error && (
        <div className="mb-8">
          <ErrorNote error={error} />
        </div>
      )}

      {mine.length > 0 && (
        <section className="mb-8 rounded-2xl border-2 border-forest bg-lime/40 p-5">
          <p className="font-medium text-forest">
            {mine.length === 1 ? "1 milestone needs" : `${mine.length} milestones need`} your action
          </p>
          <ul className="mt-2 space-y-1 text-sm">
            {mine.map((w) => (
              <li key={w.id}>
                <Link href={`/workflows/${w.id}`} className="text-forest underline underline-offset-2">
                  {w.title}
                </Link>{" "}
                <span className="text-ink-soft">
                  — {w.status === "approved" ? `claim ${formatGnot(w.amount)}` : "review the work"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4" aria-label="Milestones">
        {metrics.map((c) => {
          const body = (
            <Card className={cx("h-full p-5 transition-colors", c.tone, c.href && "hover:border-forest")}>
              <p className="text-sm font-medium text-forest">{c.label}</p>
              <p className="mt-3 font-serif text-[44px] leading-none text-forest tabular-nums">
                {c.value !== undefined ? c.value : <Skeleton className="h-10 w-12" />}
              </p>
              <p className="mt-3 text-sm text-ink-soft">{c.note}</p>
            </Card>
          );
          return c.href ? (
            <Link key={c.label} href={c.href} className="rounded-2xl">
              {body}
            </Link>
          ) : (
            <div key={c.label}>{body}</div>
          );
        })}
      </section>

      <section className="mt-3 rounded-2xl bg-forest p-5 text-butter md:p-7" aria-label="Money">
        <div className="flex flex-col gap-1 md:flex-row md:items-baseline md:justify-between">
          <p className="text-sm text-butter/75">Money currently held</p>
          {backed !== undefined && (
            <p className={cx("text-sm", backed ? "text-lime" : "text-orange")}>
              {backed ? "✓ Fully backed — every held grant is in the account" : "Held balance is below what is owed"}
            </p>
          )}
        </div>
        <p className="mt-2 font-serif text-[44px] leading-none tabular-nums md:text-6xl">
          {s ? formatGnot(s.escrowed) : <Skeleton className="h-12 w-40 opacity-30" />}
        </p>
        <dl className="mt-7 grid grid-cols-1 gap-4 border-t border-butter/15 pt-5 min-[420px]:grid-cols-2 lg:grid-cols-4">
          {money.map((m) => (
            <div key={m.label}>
              <dt className="flex items-center gap-2 text-sm text-butter/80">
                <span className={cx("size-2.5 rounded-full", m.dot)} aria-hidden />
                {m.label}
              </dt>
              <dd className="mt-1 text-xl font-medium tabular-nums">
                {m.value !== undefined ? formatGnot(m.value) : "…"}
              </dd>
              <dd className="text-xs text-butter/60">{m.note}</dd>
            </div>
          ))}
        </dl>
        <Disclosure summary="Technical details" className="mt-5 [&_summary]:text-butter/60 [&_summary:hover]:text-lime">
          <p className="text-xs text-butter/70">
            &quot;Still held&quot; is the registry&apos;s own record (<code className="font-mono">Escrowed()</code>):{" "}
            {s ? formatGnot(s.escrowed) : "…"}. The registry account&apos;s actual bank balance (
            <code className="font-mono">Holdings()</code>) is {s ? formatGnot(s.holdings) : "…"}. Realm:{" "}
            <span className="font-mono break-all">{realms.registry}</span> on {config.chainId}.
          </p>
        </Disclosure>
      </section>

      <div className="mt-14 grid gap-12 lg:grid-cols-[1.3fr_1fr]">
        <section>
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="font-serif text-2xl text-forest">Recent milestones</h2>
            <Link href="/activity" className="text-sm text-ink-soft hover:text-forest">
              Payment history →
            </Link>
          </div>
          <WorkflowRows
            items={workflows.data?.slice(0, 8)}
            empty={
              <EmptyState title="No milestones yet">
                <Link href="/create" className="underline">
                  Fund the first one
                </Link>
                .
              </EmptyState>
            }
          />
        </section>
        <section>
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="font-serif text-2xl text-forest">Recent activity</h2>
            <Link href="/activity" className="text-sm text-ink-soft hover:text-forest">
              See all →
            </Link>
          </div>
          <ActivityRows items={activity.data} compact />
        </section>
      </div>
    </>
  );
}
