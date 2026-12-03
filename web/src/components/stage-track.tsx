import type { Status } from "@/lib/manyhands";
import { cx } from "./ui";

type StageState = "done" | "current" | "waiting" | "failed" | "blocked";

export const STAGES = [
  { key: "registry", letter: "A", name: "Registry", verb: "Fund", owns: "Records the milestone, holds the grant in escrow and owns its status." },
  { key: "verification", letter: "B", name: "Verification", verb: "Review", owns: "Lets the assigned reviewer approve or reject. A rejection refunds the funder." },
  { key: "completion", letter: "C", name: "Completion", verb: "Pay out", owns: "Lets the grantee claim an approved milestone, exactly once." },
] as const;

export function stageStates(status: Status): [StageState, StageState, StageState] {
  switch (status) {
    case "awaiting_verification":
      return ["done", "current", "waiting"];
    case "approved":
      return ["done", "done", "current"];
    case "rejected":
      return ["done", "failed", "blocked"];
    case "completed":
      return ["done", "done", "done"];
  }
}

const STATE_LABEL: Record<StageState, string> = {
  done: "Done",
  current: "In progress",
  waiting: "Waiting",
  failed: "Rejected",
  blocked: "Refunded",
};

const MARK: Record<StageState, string> = {
  done: "border-ink bg-ink text-paper",
  current: "border-ink bg-card text-ink",
  waiting: "border-line-strong bg-card text-muted",
  failed: "border-bad bg-bad-bg text-bad",
  blocked: "border-line-strong bg-paper text-muted",
};

/** The three realms as separate stages: fund → review → pay out. */
export function StageTrack({ status, compact }: { status: Status; compact?: boolean }) {
  const states = stageStates(status);
  return (
    <ol className={cx("grid gap-3", compact ? "grid-cols-3" : "md:grid-cols-3")} aria-label="Milestone stages">
      {STAGES.map((s, i) => {
        const st = states[i];
        return (
          <li key={s.key} className="relative flex items-start gap-3">
            <span
              className={cx(
                "flex size-8 shrink-0 items-center justify-center rounded-full border font-mono text-xs transition-colors",
                MARK[st],
              )}
              aria-hidden
            >
              {st === "done" ? "✓" : st === "failed" ? "×" : s.letter}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium">
                {s.verb}
                {!compact && <span className="font-normal text-muted"> · realm {s.letter}</span>}
              </p>
              <p className={cx("text-xs", st === "failed" ? "text-bad" : "text-muted")}>{STATE_LABEL[st]}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
