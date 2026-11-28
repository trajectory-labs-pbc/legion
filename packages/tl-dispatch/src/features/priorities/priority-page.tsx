import { RecordHeader } from "@legion/ui/blocks/record-header";
import { RecordView } from "@legion/ui/blocks/record-view";
import { EmptyState, ErrorState } from "@legion/ui/blocks/states";
import { Button } from "@legion/ui/components/button";
import { TargetIcon } from "lucide-react";
import type { ReactNode } from "react";

import { usePriorities } from "@/data/priority";
import { RecordSkeleton } from "@/loading/page-skeleton";
import { usePageParams } from "@/navigation/hooks";
import { routes } from "@/navigation/routes";
import { PriorityBreadcrumb } from "@/parts/refs";
import { useDocumentTitle } from "@/upstream/shell";
import { PriorityBody, PriorityProperties } from "./details";

/** `/priorities/:id`: one priority as a record, its properties in the panel at the right. While
 *  it loads, its header's skeleton (ES4); when it fails or is gone, the state under the header's
 *  bar, with the way back (ES6). */
export function PriorityPage(): ReactNode {
  const { id } = usePageParams(routes.priorities.priority);
  const read = usePriorities();
  const found = read.state === "ready" ? read.data.find((row) => row.id === id) : undefined;
  useDocumentTitle(`${found?.title ?? "Priority"} · Dispatch`);
  if (read.state === "loading") return <RecordSkeleton label="Loading the priority" />;
  if (read.state === "error") {
    return (
      <RecordView header={<RecordHeader breadcrumb={<PriorityBreadcrumb />} />}>
        <ErrorState
          action={
            read.retry === undefined ? undefined : (
              <Button loading={read.retrying} onClick={read.retry} size="sm" variant="outline">
                Retry
              </Button>
            )
          }
          description="Dispatch did not send it."
          title="Could not load the priority."
        />
      </RecordView>
    );
  }
  const place = read.data.findIndex((row) => row.id === id) + 1;
  const row = read.data[place - 1];
  if (row === undefined) {
    return (
      <RecordView header={<RecordHeader breadcrumb={<PriorityBreadcrumb />} />}>
        <EmptyState
          description="It was ended, or its link is wrong."
          icon={<TargetIcon />}
          title="No such priority"
        />
      </RecordView>
    );
  }
  return (
    <RecordView
      header={<RecordHeader breadcrumb={<PriorityBreadcrumb place={place} />} title={row.title} />}
      panel={<PriorityProperties place={place} row={row} />}
    >
      <PriorityBody row={row} />
    </RecordView>
  );
}
