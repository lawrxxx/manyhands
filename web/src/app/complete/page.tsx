import type { Metadata } from "next";
import { Queue } from "@/components/queue";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Claim" };

export default function Page() {
  return (
    <>
      <PageHeader eyebrow="Claim · realm C" title="Approved and ready to pay out.">
        The completion realm only pays out a milestone that the verification realm approved and the registry agrees is
        approved, and only once. The grantee claims it, and the registry releases the escrowed grant to them in the same
        transaction.
      </PageHeader>
      <Queue
        status="approved"
        mineLabel="Granted to you"
        role="grantee"
        emptyMine="No approved milestone is waiting for you to claim."
        emptyAll="No approved milestone is waiting to be paid out."
      />
    </>
  );
}
