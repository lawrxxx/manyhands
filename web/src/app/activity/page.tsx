import type { Metadata } from "next";
import { ActivityLog } from "./activity-log";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Activity" };

export default function Page() {
  return (
    <>
      <PageHeader eyebrow="Activity" title="Every step, with its transaction.">
        The registry keeps an append-only log of each status change and the realm that made it. Each entry links to the
        transaction that caused it, found in its block on the node, so you can check it independently.
      </PageHeader>
      <ActivityLog />
    </>
  );
}
