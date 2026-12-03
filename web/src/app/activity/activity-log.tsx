"use client";

import { useState } from "react";
import { ActivityRows } from "@/components/lists";
import { Button, ErrorNote } from "@/components/ui";
import { useActivity } from "@/lib/hooks";

// Each entry looks up its payment reference in its block (two RPC calls), so
// the list starts short to keep the page light on a slow node.
const STEP = 20;
const MAX = 50; // the registry returns at most 50 entries per call

export function ActivityLog() {
  const [limit, setLimit] = useState(STEP);
  const { data, error } = useActivity(0, limit);
  if (error) return <ErrorNote error={error} />;
  const more = data !== undefined && data.length === limit && limit < MAX;
  return (
    <>
      <ActivityRows items={data} />
      {more && (
        <Button variant="secondary" className="mt-6" onClick={() => setLimit((l) => Math.min(MAX, l + STEP))}>
          Show more
        </Button>
      )}
    </>
  );
}
