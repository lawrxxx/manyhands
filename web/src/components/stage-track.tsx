import type { Status } from "@/lib/manyhands";
import { cx } from "./ui";

type StepState = "done" | "current" | "upcoming" | "stopped";

type Step = { title: string; detail: string; state: StepState; extra?: React.ReactNode };

/**
 * The milestone's life in plain steps, derived only from on-chain status:
 * funded → under review → approved, payment ready → paid,
 * or funded → rejected → refunded.
 */
export function timelineSteps(status: Status): Step[] {
  if (status === "reclaimed") {
    return [
      { title: "Funded", detail: "The grant was deposited and held safely.", state: "done" },
      { title: "No review by the deadline", detail: "The reviewer did not decide in time.", state: "stopped" },
      { title: "Taken back by the funder", detail: "The full grant went back to the funder.", state: "done" },
    ];
  }
  if (status === "rejected") {
    return [
      { title: "Funded", detail: "The grant was deposited and held safely.", state: "done" },
      { title: "Rejected by the reviewer", detail: "The reviewer did not approve the work.", state: "stopped" },
      { title: "Refunded to the funder", detail: "The full grant went back to the funder automatically.", state: "done" },
    ];
  }
  const order: Status[] = ["awaiting_verification", "approved", "completed"];
  const at = order.indexOf(status);
  const st = (i: number): StepState => (i < at ? "done" : i === at ? "current" : "upcoming");
  return [
    { title: "Funded", detail: "The grant is deposited and held safely until it is released.", state: "done" },
    {
      title: at > 0 ? "Work approved" : "Waiting for review",
      detail: at > 0 ? "The reviewer approved the work." : "The reviewer checks the work, then approves or rejects it.",
      state: st(0) === "current" ? "current" : "done",
    },
    {
      title: "Payment ready",
      detail: "Once approved, the grantee can claim the payment.",
      state: st(1),
    },
    {
      title: "Paid",
      detail: status === "completed" ? "The grantee received the payment." : "The payment is sent to the grantee.",
      state: status === "completed" ? "done" : "upcoming",
    },
  ];
}

const DOT: Record<StepState, string> = {
  done: " bg-emerald text-cream",
  current: " bg-lime text-forest",
  upcoming: " bg-card text-muted",
  stopped: " bg-plum text-cream",
};

/** Vertical timeline; readable on a phone, no horizontal layout needed. */
export function Timeline({ status }: { status: Status }) {
  const steps = timelineSteps(status);
  return (
    <ol className="relative" aria-label="Milestone progress">
      {steps.map((s, i) => (
        <li key={s.title} className="relative flex gap-4 pb-7 last:pb-0">
          {i < steps.length - 1 && (
            <span
              className={cx(
                "absolute top-8 bottom-0 left-[15px] w-0.5",
                s.state === "done" ? "bg-emerald" : "bg-line-strong",
              )}
              aria-hidden
            />
          )}
          <span
            className={cx(
              "relative z-10 flex size-8 shrink-0 items-center justify-center text-sm font-bold",
              DOT[s.state],
            )}
            aria-hidden
          >
            {s.state === "done" ? "✓" : s.state === "stopped" ? "×" : i + 1}
          </span>
          <div className="min-w-0 pt-1">
            <p className={cx("font-bold", s.state === "upcoming" ? "text-muted" : "text-forest")}>
              {s.title}
              {s.state === "current" && (
                <span className="ml-2 bg-lime px-2 py-0.5 text-sm font-bold text-forest">now</span>
              )}
            </p>
            <p className="mt-0.5 text-sm text-ink-soft">{s.detail}</p>
            <span className="sr-only">
              {s.state === "done" ? "complete" : s.state === "current" ? "current step" : s.state === "stopped" ? "stopped" : "not yet"}
            </span>
          </div>
        </li>
      ))}
    </ol>
  );
}
