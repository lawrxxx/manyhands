"use client";

import { ActivityRows } from "@/components/lists";
import { ErrorNote } from "@/components/ui";
import { useActivity } from "@/lib/hooks";

export function ActivityLog() {
  const { data, error } = useActivity(0, 50);
  if (error) return <ErrorNote error={error} />;
  return (
    <>
      <ActivityRows items={data} />
    </>
  );
}
