import type { Metadata } from "next";
import { Queue } from "@/components/queue";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Review work" };

export default function Page() {
  return (
    <>
      <PageHeader eyebrow="Review work" title="Milestones waiting for a decision.">
        Only the reviewer named by the funder can approve or reject a milestone. Approving lets the grantee claim the
        payment; rejecting refunds the funder straight away. Open a milestone to review it.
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
