import type { Metadata } from "next";
import { ActivityLog } from "./activity-log";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Payment history" };

export default function Page() {
  return (
    <>
      <PageHeader eyebrow="Payment history" title="Every deposit, decision and payment.">
        A permanent public record. Each entry has a payment reference you can look up yourself on the network.
      </PageHeader>
      <ActivityLog />
    </>
  );
}
