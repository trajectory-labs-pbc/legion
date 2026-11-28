import { RecordHeader } from "@legion/ui/blocks/record-header";
import { RecordView } from "@legion/ui/blocks/record-view";
import { EmptyState } from "@legion/ui/blocks/states";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@legion/ui/components/breadcrumb";
import { TargetIcon } from "lucide-react";
import type { ReactNode } from "react";

import { usePriorities } from "@/data/priority";
import { usePageParams } from "@/navigation/hooks";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { ReadView } from "@/parts/read-view";
import { useDocumentTitle } from "@/upstream/shell";
import { PriorityBody, PriorityProperties } from "./details";

/** "Priorities › #N", the way back to the list (IV4). */
function PriorityBreadcrumb({ place }: { place: number }): ReactNode {
  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink render={<PageLink page={routes.priorities.list} />}>
            Priorities
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage className="tabular-nums">#{place}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}

/** `/priorities/:id`: one priority as a record, its properties in the panel at the right. */
export function PriorityPage(): ReactNode {
  const { id } = usePageParams(routes.priorities.priority);
  const read = usePriorities();
  const found = read.state === "ready" ? read.data.find((row) => row.id === id) : undefined;
  useDocumentTitle(`${found?.title ?? "Priority"} · Dispatch`);
  return (
    <ReadView
      empty={
        <EmptyState
          description="It was ended, or its link is wrong."
          icon={<TargetIcon />}
          title="No such priority"
        />
      }
      isEmpty={(rows) => !rows.some((row) => row.id === id)}
      noun="the priority"
      read={read}
    >
      {(rows) => {
        const place = rows.findIndex((row) => row.id === id) + 1;
        const row = rows[place - 1];
        if (row === undefined) return null;
        return (
          <RecordView
            header={
              <RecordHeader breadcrumb={<PriorityBreadcrumb place={place} />} title={row.title} />
            }
            panel={<PriorityProperties place={place} row={row} />}
          >
            <PriorityBody row={row} />
          </RecordView>
        );
      }}
    </ReadView>
  );
}
