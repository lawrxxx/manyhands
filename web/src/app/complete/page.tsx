import type { Metadata } from "next";
import { Queue } from "@/components/queue";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Complete" };

export default function Page() {
  return (
    <>
      <PageHeader eyebrow="Complete · realm C" title="Approved and ready to close.">
        The completion realm only completes a workflow that the verification realm approved and the registry agrees is
        approved — and only once. The creator completes their own workflow.
      </PageHeader>
      <Queue
        status="approved"
        mineLabel="Created by you"
        role="creator"
        emptyMine="None of your workflows is waiting to be completed."
        emptyAll="No approved workflow is waiting to be completed."
      />
    </>
  );
}
