import type { Status } from "@/lib/manyhands";
import { cx } from "./ui";

type StageState = "done" | "current" | "waiting" | "failed" | "blocked";

export const STAGES = [
  { key: "registry", letter: "A", name: "Registry", verb: "Create", owns: "Creates the workflow and owns its status." },
  { key: "verification", letter: "B", name: "Verification", verb: "Verify", owns: "Lets the assigned verifier approve or reject." },
  { key: "completion", letter: "C", name: "Completion", verb: "Complete", owns: "Completes approved workflows, exactly once." },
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
  blocked: "Blocked",
};

const MARK: Record<StageState, string> = {
  done: "border-ink bg-ink text-paper",
  current: "border-ink bg-card text-ink",
  waiting: "border-line-strong bg-card text-muted",
  failed: "border-bad bg-bad-bg text-bad",
  blocked: "border-line-strong bg-paper text-muted",
};

/** The three realms as separate stages: create → verify → complete. */
export function StageTrack({ status, compact }: { status: Status; compact?: boolean }) {
  const states = stageStates(status);
  return (
    <ol className={cx("grid gap-3", compact ? "grid-cols-3" : "md:grid-cols-3")} aria-label="Workflow stages">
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
