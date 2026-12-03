"use client";

import { useCallback, useState } from "react";
import useSWR from "swr";
import { isConfigured } from "./config";
import {
  activityTxHash,
  getCompletion,
  getDecision,
  getStats,
  getWorkflow,
  listActivity,
  listAllWorkflows,
  listWorkflows,
  type Activity,
} from "./manyhands";
import { WalletError, type TxReceipt } from "./wallet";

// Chain state is polled so every view follows what is on-chain, and
// re-fetched immediately after a confirmed transaction (see useTx).
const LIVE = { refreshInterval: 8000, revalidateOnFocus: true };

const key = (...parts: (string | number)[]) => (isConfigured ? parts.join(":") : null);

export const useStats = () => useSWR(key("stats"), getStats, LIVE);
export const useWorkflows = (limit = 50) => useSWR(key("workflows", limit), () => listWorkflows(0, limit), LIVE);
/** Every milestone (paged), for queues and "needs your action". */
export const useAllWorkflows = () => useSWR(key("workflows", "all"), () => listAllWorkflows(), LIVE);
export const useWorkflow = (id: number) => useSWR(key("workflow", id), () => getWorkflow(id), LIVE);
export const useActivity = (id = 0, limit = 50) => useSWR(key("activity", id, limit), () => listActivity(id, 0, limit), LIVE);
export const useDecision = (id: number) => useSWR(key("decision", id), () => getDecision(id), LIVE);
export const useCompletion = (id: number) => useSWR(key("completion", id), () => getCompletion(id), LIVE);

export const useActivityTx = (a: Activity) =>
  useSWR(isConfigured ? `tx:${a.kind}:${a.workflowId}:${a.height}` : null, () => activityTxHash(a), {
    revalidateOnFocus: false,
    shouldRetryOnError: true,
    errorRetryCount: 3,
  });

export type TxState =
  | { phase: "idle" }
  | { phase: "signing" }
  | { phase: "confirming" }
  | { phase: "success"; receipt: TxReceipt; message: string }
  | { phase: "error"; error: WalletError };

/**
 * Runs a wallet transaction and tracks its phase. "success" is only reached
 * after the transaction is confirmed by the node (see callRealm).
 */
export function useTx() {
  const [state, setState] = useState<TxState>({ phase: "idle" });

  const run = useCallback(
    async (send: () => Promise<TxReceipt>, successMessage: string, after?: (r: TxReceipt) => unknown) => {
      setState({ phase: "signing" });
      // callRealm resolves only after on-chain confirmation; between the
      // wallet popup closing and that point the UI shows "confirming".
      const timer = setTimeout(() => setState((s) => (s.phase === "signing" ? { phase: "confirming" } : s)), 2500);
      try {
        const receipt = await send();
        clearTimeout(timer);
        if (after) await after(receipt);
        setState({ phase: "success", receipt, message: successMessage });
        return receipt;
      } catch (e) {
        clearTimeout(timer);
        const error = e instanceof WalletError ? e : new WalletError("unknown", e instanceof Error ? e.message : String(e));
        setState({ phase: "error", error });
        return null;
      }
    },
    [],
  );

  const reset = useCallback(() => setState({ phase: "idle" }), []);
  const busy = state.phase === "signing" || state.phase === "confirming";
  // Sent, but not confirmed in time: it may still go through. Sending the
  // same action again could pay twice, so callers keep their actions locked.
  const pending = state.phase === "error" && state.error.kind === "pending";
  return { state, run, reset, busy, pending };
}
