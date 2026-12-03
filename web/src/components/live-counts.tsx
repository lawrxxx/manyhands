"use client";

import Link from "next/link";
import { isConfigured } from "@/lib/config";
import { useStats } from "@/lib/hooks";
import { formatGnot } from "@/lib/manyhands";
import { Skeleton } from "./ui";

/** Live totals read from the registry realm. Never sample data. */
export function LiveCounts() {
  const { data, error } = useStats();
  const rows: [string, string | number | undefined][] = [
    ["Milestones funded", data?.total],
    ["Waiting for review", data?.awaitingVerification],
    ["Held safely right now", data && formatGnot(data.holdings)],
    ["Paid to grantees", data && formatGnot(data.paidOut)],
  ];
  return (
    <div className="bg-forest p-6 text-butter">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-bold text-lime">Live from the network</p>
        <span className="flex items-center gap-1.5 text-sm text-butter">
          {data ? "live" : error ? "unavailable" : isConfigured ? "loading" : "not configured"}
        </span>
      </div>
      <dl className="mt-3">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-4 py-3">
            <dt className="text-sm text-butter">{label}</dt>
            <dd className="font-serif text-xl tabular-nums">
              {value !== undefined ? value : error || !isConfigured ? ", " : <Skeleton className="h-6 w-10 opacity-30" />}
            </dd>
          </div>
        ))}
      </dl>
      <Link href="/activity" className="mt-2 inline-flex min-h-10 items-center text-sm text-lime hover:underline">
        See the payment history →
      </Link>
    </div>
  );
}
