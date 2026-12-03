import type { Metadata } from "next";
import { Queue } from "@/components/queue";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Claim payment" };

export default function Page() {
  return (
    <>
      <PageHeader eyebrow="Claim payment" title="Approved and ready to be paid.">
        Once the reviewer approves a milestone, its grantee can claim the payment — once, and only to their own wallet.
        Open a milestone to claim it.
      </PageHeader>
      <Queue
        status="approved"
        mineLabel="Yours to claim"
        role="grantee"
        emptyMine="No approved milestone is waiting for you to claim."
        emptyAll="No approved milestone is waiting to be paid."
      />
    </>
  );
}
