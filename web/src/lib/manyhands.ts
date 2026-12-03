// Typed reads of the three manyhands realms. Every value shown in the UI
// comes from these calls, i.e. from chain state.
//
// In the realms a grant milestone is a "workflow": creator = funder,
// verifier = reviewer, and the grantee is paid when it is completed.

import { realms } from "./config";
import { findTxHash, qevalJSON } from "./rpc";

export type Status = "awaiting_verification" | "approved" | "rejected" | "completed";

export type Workflow = {
  id: number;
  ref: string;
  title: string;
  description: string;
  creator: string; // the funder
  grantee: string;
  verifier: string; // the reviewer
  amount: number; // grant in ugnot, held in escrow by the registry realm
  settlement: "" | "paid" | "refunded";
  status: Status;
  createdAt: number;
  createdTime: number;
  updatedAt: number;
};

export type ActivityKind = "created" | "approved" | "rejected" | "completed";

export type Activity = {
  kind: ActivityKind;
  workflowId: number;
  actor: string;
  realm: string;
  height: number;
  time: number;
};

export type Stats = {
  total: number;
  awaitingVerification: number;
  approved: number;
  rejected: number;
  completed: number;
  events: number;
  escrowed: number; // ugnot, by the registry's bookkeeping
  holdings: number; // ugnot, the registry realm's actual bank balance
  paidOut: number;
  refunded: number;
};

export type Decision = {
  workflowId: number;
  approved: boolean;
  verifier: string;
  note: string;
  height: number;
  time: number;
};

export type Completion = {
  workflowId: number;
  completedBy: string;
  height: number;
  time: number;
};

const int = (n: number) => Math.max(0, Math.trunc(n));

export const getStats = () => qevalJSON<Stats>(realms.registry, "StatsJSON()");

export const listWorkflows = (offset = 0, limit = 50) =>
  qevalJSON<Workflow[]>(realms.registry, `ListJSON(${int(offset)}, ${int(limit)})`);

export const getWorkflow = (id: number) => qevalJSON<Workflow | null>(realms.registry, `WorkflowJSON(${int(id)})`);

/** Activity, newest first. id = 0 means all workflows. */
export const listActivity = (id = 0, offset = 0, limit = 50) =>
  qevalJSON<Activity[]>(realms.registry, `EventsJSON(${int(id)}, ${int(offset)}, ${int(limit)})`);

export const getDecision = (id: number) =>
  qevalJSON<Decision | null>(realms.verification, `DecisionJSON(${int(id)})`);

export const getCompletion = (id: number) =>
  qevalJSON<Completion | null>(realms.completion, `CompletionJSON(${int(id)})`);

// The registry emits one event per status change; it identifies the
// transaction that caused each activity entry.
const EVENT_FOR: Record<ActivityKind, string> = {
  created: "WorkflowCreated",
  approved: "WorkflowVerified",
  rejected: "WorkflowVerified",
  completed: "WorkflowCompleted",
};

const txCache = new Map<string, Promise<string | null>>();

/** Hash of the transaction that produced an activity entry, read from the block. */
export function activityTxHash(a: Activity): Promise<string | null> {
  const key = `${a.kind}:${a.workflowId}:${a.height}`;
  let p = txCache.get(key);
  if (!p) {
    p = findTxHash(a.height, realms.registry, EVENT_FOR[a.kind], a.workflowId).catch((e) => {
      txCache.delete(key);
      throw e;
    });
    txCache.set(key, p);
  }
  return p;
}

export const STATUS_LABEL: Record<Status, string> = {
  awaiting_verification: "Awaiting review",
  approved: "Approved",
  rejected: "Rejected",
  completed: "Paid out",
};

export const ACTIVITY_LABEL: Record<ActivityKind, string> = {
  created: "Funded",
  approved: "Approved",
  rejected: "Rejected, refunded",
  completed: "Paid out",
};

export const REALM_NAME: Record<string, string> = {
  [realms.registry]: "Registry",
  [realms.verification]: "Verification",
  [realms.completion]: "Completion",
};

export const formatRef = (id: number) => `MS-${String(id).padStart(4, "0")}`;

export const UGNOT_PER_GNOT = 1_000_000;

/** 1500000 -> "1.5 GNOT". */
export function formatGnot(ugnot: number): string {
  const v = ugnot / UGNOT_PER_GNOT;
  return `${v.toLocaleString("en-US", { maximumFractionDigits: 6 })} GNOT`;
}
