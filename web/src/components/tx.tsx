"use client";

import { config, txLink } from "@/lib/config";
import { useActivityTx, type TxState } from "@/lib/hooks";
import type { Activity } from "@/lib/manyhands";
import { Disclosure, cx } from "./ui";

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
      className={cx(" text-sm text-forest underline hover:underline", className)}
    >
      {shortHash(hash)} ↗
    </a>
  );
}

/** Resolves the hash of the transaction behind an activity entry from its block. */
export function ActivityTx({ activity }: { activity: Activity }) {
  const { data, error, isLoading } = useActivityTx(activity);
  if (isLoading) return <span className="skeleton inline-block h-3 w-24 align-middle" aria-label="Loading transaction" />;
  if (error || !data) return <span className="text-sm text-muted">block {activity.height}</span>;
  return <TxHash hash={data} />;
}

/** Turns a realm's refusal into a sentence a non-developer can act on. */
export function friendlyRealmError(raw: string): string {
  const m = raw.toLowerCase();
  if (m.includes("only the assigned reviewer")) return "This action is only available to the assigned reviewer.";
  if (m.includes("only the grantee")) return "Only the grantee named on this milestone can claim the payment.";
  if (m.includes("rejection reason")) return "Please add a reason before rejecting.";
  if (m.includes("only the funder can reclaim")) return "Only the funder can take back this grant.";
  if (m.includes("within its review deadline")) return "The reviewer still has time. You can take the grant back after the review deadline.";
  if (m.includes("can no longer be reclaimed")) return "This grant has already been decided, so it can't be taken back.";
  if (m.includes("review deadline must be")) return "Choose a review deadline between 1 and 365 days.";
  if (m.includes("not been approved") || m.includes("not approved") || m.includes("invalid") || m.includes("awaiting"))
    return "This milestone cannot move to the next stage yet.";
  if (m.includes("already")) return "This step has already been completed for this milestone.";
  if (m.includes("grant too small")) return "The grant is too small. The minimum is 0.001 GNOT.";
  if (m.includes("invalid grantee address")) return "The grantee's wallet address isn't valid.";
  if (m.includes("invalid reviewer address")) return "The reviewer's wallet address isn't valid.";
  if (m.includes("unknown milestone")) return "This milestone doesn't exist.";
  return "We couldn't complete this action. Your grant has not been updated.";
}

const ERROR_TITLE: Record<string, string> = {
  rejected: "You cancelled the request in your wallet",
  insufficient_funds: "Not enough GNOT in your wallet",
  realm_rejected: "The network refused this action",
  network: "We couldn't reach the network",
  not_installed: "Wallet not found",
  wrong_network: "Your wallet is on a different network",
  unknown: "Something went wrong",
};

/** Live status of a transaction submitted from this page. */
export function TxNotice({ state, onDismiss }: { state: TxState; onDismiss?: () => void }) {
  if (state.phase === "idle") return null;

  if (state.phase === "signing" || state.phase === "confirming") {
    return (
      <div role="status" className="flex items-start gap-3 bg-butter px-4 py-3.5 text-sm">
        <div>
          <p className="font-bold text-forest">
            {state.phase === "signing" ? "Waiting for you to approve in your wallet…" : "Processing on the network…"}
          </p>
          <p className="text-ink-soft">
            {state.phase === "signing"
              ? "Check the amount and details in Adena, then approve."
              : "Usually a few seconds. We only show it as done once the network confirms it."}
          </p>
        </div>
      </div>
    );
  }

  if (state.phase === "success") {
    return (
      <div role="status" className="bg-ok-bg px-4 py-3.5 text-sm">
        <p className="font-bold text-ok">✓ Confirmed. {state.message}</p>
        <p className="mt-1 text-ink-soft">
          Payment reference: <TxHash hash={state.receipt.hash} />
        </p>
        <Disclosure summary="Technical details" className="mt-1">
          <p className="text-sm text-muted">
            Included in block {state.receipt.height} on {config.chainId}.
          </p>
        </Disclosure>
      </div>
    );
  }

  const { error } = state;
  if (error.kind === "pending") {
    return (
      <div role="status" className="bg-butter px-4 py-3.5 text-sm">
        <p className="font-bold text-forest">Still processing</p>
        <p className="mt-1 text-forest">
          Your transaction was sent but the network hasn&apos;t confirmed it yet. Don&apos;t send it again. This page
          updates on its own once it is confirmed.
        </p>
        {error.hash && (
          <p className="mt-1 text-forest">
            Payment reference: <TxHash hash={error.hash} />
          </p>
        )}
      </div>
    );
  }
  const plain =
    error.kind === "realm_rejected"
      ? friendlyRealmError(error.message)
      : error.kind === "rejected"
        ? "Nothing was sent. Your grant has not been updated."
        : error.kind === "insufficient_funds"
          ? "Add a little test GNOT to cover the amount and the network fee."
          : error.kind === "wrong_network"
            ? `Switch Adena to ${config.chainName} (${config.chainId}) and try again.`
            : "We couldn't complete this action. Your grant has not been updated.";
  return (
    <div role="alert" className="bg-bad-bg px-4 py-3.5 text-sm">
      <div className="flex items-start justify-between gap-4">
        <p className="font-bold text-bad">{ERROR_TITLE[error.kind]}</p>
        {onDismiss && (
          <button onClick={onDismiss} className="min-h-8 text-sm text-bad " aria-label="Dismiss">
            Dismiss
          </button>
        )}
      </div>
      <p className="mt-1 text-ink">{plain}</p>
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
      <Disclosure summary="Technical details" className="mt-1">
        <p className="break-words text-sm text-ink-soft">{error.message}</p>
        {error.hash && (
          <p className="mt-1 text-sm text-ink-soft">
            Reference: <TxHash hash={error.hash} />
          </p>
        )}
      </Disclosure>
    </div>
  );
}
