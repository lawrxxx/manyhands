import type { Metadata } from "next";
import { Queue } from "@/components/queue";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Review" };

export default function Page() {
  return (
    <>
      <PageHeader eyebrow="Review · realm B" title="Milestones awaiting a decision.">
        Only the reviewer the funder named can approve or reject a milestone. The verification realm checks the signer of
        every decision against the registry&apos;s record, then reports it to the registry in the same transaction. A
        rejection returns the escrowed grant to the funder.
      </PageHeader>
      <Queue
        status="awaiting_verification"
        mineLabel="Assigned to you"
        role="verifier"
        emptyMine="Nothing is waiting for your review."
        emptyAll="No milestone is awaiting review."
      />
    </>
  );
}
