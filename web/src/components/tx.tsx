"use client";

import { config, txLink } from "@/lib/config";
import { useActivityTx, type TxState } from "@/lib/hooks";
import type { Activity } from "@/lib/manyhands";
import { cx } from "./ui";

export function shortHash(h: string) {
  return h.length > 14 ? `${h.slice(0, 8)}…${h.slice(-4)}` : h;
}

/** A transaction hash linking to the node's own record of it. */
export function TxHash({ hash, className }: { hash: string; className?: string }) {
  return (
    <a
      href={txLink(hash)}
      target="_blank"
      rel="noreferrer"
      title={`${hash}\nOpen the transaction on the RPC node`}
      className={cx("font-mono text-[12px] text-accent underline-offset-2 hover:underline", className)}
    >
      {shortHash(hash)} ↗
    </a>
  );
}

/** Resolves the hash of the transaction behind an activity entry from its block. */
export function ActivityTx({ activity }: { activity: Activity }) {
  const { data, error, isLoading } = useActivityTx(activity);
  if (isLoading) return <span className="skeleton inline-block h-3 w-24 align-middle" aria-label="Loading transaction" />;
  if (error || !data) return <span className="font-mono text-[12px] text-muted">block {activity.height}</span>;
  return <TxHash hash={data} />;
}

/** Live status of a transaction submitted from this page. */
export function TxNotice({ state, onDismiss }: { state: TxState; onDismiss?: () => void }) {
  if (state.phase === "idle") return null;

  if (state.phase === "signing" || state.phase === "confirming") {
    return (
      <div role="status" className="flex items-start gap-3 rounded-md border border-line-strong bg-paper px-4 py-3 text-sm">
        <span className="mt-1.5 size-2 shrink-0 animate-pulse rounded-full bg-accent" aria-hidden />
        <div>
          <p className="font-medium">
            {state.phase === "signing" ? "Waiting for your wallet…" : "Waiting for the block…"}
          </p>
          <p className="text-muted">
            {state.phase === "signing"
              ? "Review and approve the transaction in Adena."
              : `Broadcast to ${config.chainId}. Nothing is shown as done until the chain confirms it.`}
          </p>
        </div>
      </div>
    );
  }

  if (state.phase === "success") {
    return (
      <div role="status" className="rounded-md border border-ok/30 bg-ok-bg px-4 py-3 text-sm text-ok">
        <p className="font-medium">{state.message}</p>
        <p className="mt-1 text-ink-soft">
          Confirmed in block {state.receipt.height} · <TxHash hash={state.receipt.hash} />
        </p>
      </div>
    );
  }

  const { error } = state;
  const title: Record<string, string> = {
    rejected: "Request declined",
    insufficient_funds: "Not enough GNOT",
    realm_rejected: "Rejected by the realm",
    network: "Network problem",
    not_installed: "Wallet not found",
    wrong_network: "Wrong network",
    unknown: "Transaction failed",
  };
  return (
    <div role="alert" className="rounded-md border border-bad/30 bg-bad-bg px-4 py-3 text-sm text-bad">
      <div className="flex items-start justify-between gap-4">
        <p className="font-medium">{title[error.kind]}</p>
        {onDismiss && (
          <button onClick={onDismiss} className="text-xs text-bad/80 hover:text-bad" aria-label="Dismiss">
            Dismiss
          </button>
        )}
      </div>
      <p className="mt-1 break-words text-ink-soft">{error.message}</p>
      {error.kind === "insufficient_funds" && (
        <p className="mt-1">
          <a href={config.faucetUrl} target="_blank" rel="noreferrer" className="underline">
            Get test GNOT from the faucet ↗
          </a>
        </p>
      )}
      {error.kind === "not_installed" && (
        <p className="mt-1">
          <a href="https://adena.app" target="_blank" rel="noreferrer" className="underline">
            Install Adena ↗
          </a>
        </p>
      )}
      {error.hash && (
        <p className="mt-1 text-ink-soft">
          Transaction: <TxHash hash={error.hash} />
        </p>
      )}
    </div>
  );
}
