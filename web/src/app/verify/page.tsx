import type { Metadata } from "next";
import { Queue } from "@/components/queue";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Verify" };

export default function Page() {
  return (
    <>
      <PageHeader eyebrow="Verify · realm B" title="Workflows awaiting a decision.">
        Only the verifier named at creation can approve or reject a workflow. The verification realm checks the signer
        of every decision against the registry&apos;s record, then reports the result back to the registry in the same
        transaction.
      </PageHeader>
      <Queue
        status="awaiting_verification"
        mineLabel="Assigned to you"
        role="verifier"
        emptyMine="Nothing is waiting for your decision."
        emptyAll="No workflow is awaiting verification."
      />
    </>
  );
}
