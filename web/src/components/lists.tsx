"use client";

import Link from "next/link";
import { ACTIVITY_LABEL, REALM_NAME, formatGnot, formatRef, type Activity, type Workflow } from "@/lib/manyhands";
import { ActivityTx } from "./tx";
import { useWallet } from "./wallet-provider";
import { Address, EmptyState, Skeleton, StatusBadge, cx, timeAgo } from "./ui";

export function WorkflowRows({ items, empty }: { items: Workflow[] | undefined; empty?: React.ReactNode }) {
  const { address } = useWallet();
  if (!items) return <RowsSkeleton />;
  if (items.length === 0) return <>{empty ?? <EmptyState title="No milestones yet" />}</>;
  return (
    <ul className="divide-y divide-line border-y border-line">
      {items.map((w) => (
        <li key={w.id}>
          <Link
            href={`/workflows/${w.id}`}
            className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-1 py-4 transition-colors hover:bg-butter md:grid-cols-[6rem_minmax(0,1fr)_10rem_5rem]"
          >
            <span className="font-mono text-xs text-muted md:order-none">{w.ref}</span>
            <span className="col-span-2 min-w-0 md:col-span-1">
              <span className="block truncate text-[15px] font-medium text-forest">{w.title}</span>
              <span className="block truncate text-sm text-muted">
                <span className="text-ink-soft">{formatGnot(w.amount)}</span> to <Address value={w.grantee} you={address} />
              </span>
            </span>
            <span>
              <StatusBadge status={w.status} />
            </span>
            <span className="text-right text-xs text-muted">{timeAgo(w.createdTime)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const KIND_STYLE: Record<Activity["kind"], string> = {
  created: "text-forest",
  approved: "text-ok",
  rejected: "text-plum",
  completed: "text-forest",
};

const ACTIVITY_WHO: Record<Activity["kind"], string> = {
  created: "funder",
  approved: "reviewer",
  rejected: "reviewer",
  completed: "grantee",
};

export function ActivityRows({
  items,
  showWorkflow = true,
  compact = false,
  empty,
}: {
  items: Activity[] | undefined;
  showWorkflow?: boolean;
  compact?: boolean;
  empty?: React.ReactNode;
}) {
  const { address } = useWallet();
  if (!items) return <RowsSkeleton />;
  if (items.length === 0) return <>{empty ?? <EmptyState title="No activity yet" />}</>;
  return (
    <ol className="divide-y divide-line border-y border-line">
      {items.map((a) => (
        <li
          key={`${a.kind}-${a.workflowId}-${a.height}`}
          className={cx(
            "grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 px-1 py-3.5 text-sm",
            !compact && "md:grid-cols-[7rem_6rem_1fr_9rem_8rem]",
          )}
        >
          <span className={cx("font-medium", KIND_STYLE[a.kind])}>{ACTIVITY_LABEL[a.kind]}</span>
          <span className="text-right md:text-left">
            {showWorkflow ? (
              <Link href={`/workflows/${a.workflowId}`} className="font-mono text-xs text-forest underline decoration-emerald/50 underline-offset-2">
                {formatRef(a.workflowId)}
              </Link>
            ) : (
              <span className="text-xs text-muted">{ACTIVITY_WHO[a.kind]}</span>
            )}
          </span>
          <span className="text-muted">
            by <Address value={a.actor} you={address} />
            <span className="sr-only"> via the {REALM_NAME[a.realm] ?? a.realm} realm</span>
          </span>
          <span className={cx("text-xs text-muted", compact ? "text-right" : "md:text-right")}>{timeAgo(a.time)}</span>
          <span className={cx(!compact && "md:text-right")}>
            <ActivityTx activity={a} />
          </span>
        </li>
      ))}
    </ol>
  );
}

function RowsSkeleton() {
  return (
    <div className="space-y-4 border-y border-line py-4" aria-label="Loading">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-4">
          <Skeleton className="w-16" />
          <Skeleton className="flex-1" />
          <Skeleton className="w-24" />
        </div>
      ))}
    </div>
  );
}
