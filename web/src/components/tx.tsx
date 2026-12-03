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
      className={cx("font-mono text-[12px] text-forest underline underline-offset-2 decoration-emerald/50 hover:underline", className)}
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

/** Turns a realm's refusal into a sentence a non-developer can act on. */
export function friendlyRealmError(raw: string): string {
  const m = raw.toLowerCase();
  if (m.includes("only the assigned reviewer")) return "This action is only available to the assigned reviewer.";
  if (m.includes("only the grantee")) return "Only the grantee named on this milestone can claim the payment.";
  if (m.includes("rejection reason")) return "Please add a reason before rejecting.";
  if (m.includes("not been approved") || m.includes("not approved") || m.includes("invalid transition") || m.includes("awaiting"))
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
      <div role="status" className="flex items-start gap-3 rounded-2xl border border-forest/20 bg-butter px-4 py-3.5 text-sm">
        <span className="mt-1.5 size-2.5 shrink-0 animate-pulse rounded-full bg-emerald" aria-hidden />
        <div>
          <p className="font-medium text-forest">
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
      <div role="status" className="rounded-2xl border border-emerald/30 bg-ok-bg px-4 py-3.5 text-sm">
        <p className="font-medium text-ok">✓ Confirmed. {state.message}</p>
        <p className="mt-1 text-ink-soft">
          Payment reference: <TxHash hash={state.receipt.hash} />
        </p>
        <Disclosure summary="Technical details" className="mt-1">
          <p className="text-xs text-muted">
            Included in block {state.receipt.height} on {config.chainId}.
          </p>
        </Disclosure>
      </div>
    );
  }

  const { error } = state;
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
    <div role="alert" className="rounded-2xl border border-bad/30 bg-bad-bg px-4 py-3.5 text-sm">
      <div className="flex items-start justify-between gap-4">
        <p className="font-medium text-bad">{ERROR_TITLE[error.kind]}</p>
        {onDismiss && (
          <button onClick={onDismiss} className="min-h-8 text-xs text-bad/80 hover:text-bad" aria-label="Dismiss">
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
        <p className="break-words font-mono text-xs text-ink-soft">{error.message}</p>
        {error.hash && (
          <p className="mt-1 text-xs text-ink-soft">
            Reference: <TxHash hash={error.hash} />
          </p>
        )}
      </Disclosure>
    </div>
  );
}
