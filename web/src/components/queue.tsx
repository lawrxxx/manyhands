"use client";

import { useState } from "react";
import { WorkflowRows } from "./lists";
import { useWallet } from "./wallet-provider";
import { EmptyState, ErrorNote, cx } from "./ui";
import { useAllWorkflows } from "@/lib/hooks";
import type { Status, Workflow } from "@/lib/manyhands";

/**
 * A filtered list of milestones in one status, with a toggle between the
 * ones the connected account can act on and all of them.
 */
export function Queue({
  status,
  mineLabel,
  role,
  emptyMine,
  emptyAll,
}: {
  status: Status;
  mineLabel: string;
  /** Which address on the milestone counts as "mine". */
  role: "verifier" | "creator" | "grantee";
  emptyMine: string;
  emptyAll: string;
}) {
  const { address } = useWallet();
  const { data, error } = useAllWorkflows();
  const [scope, setScope] = useState<"mine" | "all">("mine");
  const effective = address ? scope : "all";

  const inStatus = data?.filter((w) => w.status === status);
  const items = effective === "mine" && address ? inStatus?.filter((w: Workflow) => w[role] === address) : inStatus;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-1 text-sm" role="tablist">
        {(["mine", "all"] as const).map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={effective === s}
            disabled={s === "mine" && !address}
            onClick={() => setScope(s)}
            className={cx(
              "min-h-10 px-4 py-2 disabled:cursor-not-allowed disabled:opacity-50",
              effective === s ? "bg-forest text-butter" : "text-ink-soft ",
            )}
          >
            {s === "mine" ? mineLabel : "Everyone's"}
            {s === "mine" && !address && " (connect wallet)"}
          </button>
        ))}
      </div>
      {error ? (
        <ErrorNote error={error} />
      ) : (
        <WorkflowRows items={items} empty={<EmptyState title={effective === "mine" ? emptyMine : emptyAll} />} />
      )}
    </div>
  );
}
