"use client";

import Link from "next/link";
import { ActivityRows, WorkflowRows } from "@/components/lists";
import { ButtonLink, Card, EmptyState, ErrorNote, Eyebrow, PageHeader, Skeleton } from "@/components/ui";
import { useActivity, useStats, useWorkflows } from "@/lib/hooks";
import { formatGnot } from "@/lib/manyhands";

export function Dashboard() {
  const stats = useStats();
  const workflows = useWorkflows(8);
  const activity = useActivity(0, 10);
  const error = stats.error || workflows.error || activity.error;

  const s = stats.data;
  const cards: { label: string; value?: string | number; note: string; href?: string }[] = [
    { label: "Milestones", value: s?.total, note: "Funded in realm A" },
    { label: "Awaiting review", value: s?.awaitingVerification, note: "Waiting for a reviewer", href: "/verify" },
    { label: "Approved", value: s?.approved, note: "Ready for the grantee to claim", href: "/complete" },
    { label: "Paid out", value: s?.completed, note: s ? `${formatGnot(s.paidOut)} to grantees` : "Paid by realm A" },
  ];
  // The registry's bookkeeping must match its actual bank balance.
  const backed = s ? s.holdings >= s.escrowed : undefined;

  return (
    <>
      <PageHeader
        eyebrow="Dashboard"
        title="Everything on-chain, at a glance."
        actions={<ButtonLink href="/create">Fund a milestone</ButtonLink>}
      >
        Figures are read live from the registry realm and refresh every few seconds.
        {s && s.rejected > 0 && (
          <>
            {" "}
            {s.rejected} rejected so far, {formatGnot(s.refunded)} refunded to funders.
          </>
        )}
      </PageHeader>

      {error && (
        <div className="mb-8">
          <ErrorNote error={error} />
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map((c) => {
          const body = (
            <Card className="h-full p-5 transition-colors hover:border-line-strong">
              <p className="text-sm text-muted">{c.label}</p>
              <p className="mt-3 font-serif text-4xl tabular-nums">
                {c.value !== undefined ? c.value : <Skeleton className="h-9 w-12" />}
              </p>
              <p className="mt-2 text-xs text-muted">{c.note}</p>
            </Card>
          );
          return c.href ? (
            <Link key={c.label} href={c.href}>
              {body}
            </Link>
          ) : (
            <div key={c.label}>{body}</div>
          );
        })}
      </section>

      <section className="mt-3">
        <Card className="flex flex-col gap-2 p-5 text-sm md:flex-row md:items-center md:justify-between">
          <p>
            <span className="text-muted">In escrow (registry&apos;s record): </span>
            <span className="font-medium tabular-nums">{s ? formatGnot(s.escrowed) : "…"}</span>
            <span className="mx-3 text-line-strong">·</span>
            <span className="text-muted">Registry&apos;s bank balance: </span>
            <span className="font-medium tabular-nums">{s ? formatGnot(s.holdings) : "…"}</span>
          </p>
          {backed !== undefined && (
            <p className={backed ? "text-ok" : "text-bad"}>
              {backed ? "✓ Every escrowed grant is backed by coins held on-chain" : "Balance below escrow"}
            </p>
          )}
        </Card>
      </section>

      <div className="mt-14 grid gap-12 lg:grid-cols-[1.3fr_1fr]">
        <section>
          <div className="mb-4 flex items-baseline justify-between">
            <Eyebrow>Recent milestones</Eyebrow>
            <Link href="/activity" className="text-xs text-muted hover:text-ink">
              Full history →
            </Link>
          </div>
          <WorkflowRows
            items={workflows.data}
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
            <Eyebrow>Recent activity</Eyebrow>
            <Link href="/activity" className="text-xs text-muted hover:text-ink">
              All activity →
            </Link>
          </div>
          <ActivityRows items={activity.data} compact />
        </section>
      </div>
    </>
  );
}
