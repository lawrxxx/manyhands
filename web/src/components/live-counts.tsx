"use client";

import Link from "next/link";
import { isConfigured } from "@/lib/config";
import { useStats } from "@/lib/hooks";
import { formatGnot } from "@/lib/manyhands";
import { Card, Eyebrow, Skeleton } from "./ui";

/** Live totals read from the registry realm. */
export function LiveCounts() {
  const { data, error } = useStats();
  const rows: [string, string | number | undefined][] = [
    ["Milestones", data?.total],
    ["Awaiting review", data?.awaitingVerification],
    ["In escrow", data && formatGnot(data.holdings)],
    ["Paid to grantees", data && formatGnot(data.paidOut)],
  ];
  return (
    <Card className="p-6">
      <div className="flex items-center justify-between">
        <Eyebrow>Live from the registry</Eyebrow>
        <span className="flex items-center gap-1.5 text-[11px] text-muted">
          <span className={`size-1.5 rounded-full ${data ? "bg-ok" : "bg-line-strong"}`} aria-hidden />
          {data ? "on-chain" : error ? "unavailable" : isConfigured ? "reading" : "not configured"}
        </span>
      </div>
      <dl className="mt-4 divide-y divide-line">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between py-3">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="font-serif text-2xl tabular-nums">
              {value !== undefined ? value : error || !isConfigured ? "—" : <Skeleton className="h-6 w-8" />}
            </dd>
          </div>
        ))}
      </dl>
      <Link href="/activity" className="mt-2 inline-block text-xs text-muted hover:text-ink">
        See every transaction →
      </Link>
    </Card>
  );
}
