import { ListRow } from "@legion/ui/blocks/list-row";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import type { ReactNode } from "react";

import type { PriorityRow } from "@/data/priority";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { Assignee } from "@/parts/issue-row";
import { WorkCounts } from "./details";

/**
 * A priority as one 36 px row: its place, its title, then its work's counts, its owner and its
 * newest event. The whole row opens its page; below 768 px the row keeps the place and the title.
 */
export function PriorityListRow({
  row,
  place,
  now,
  highlighted,
  onHighlight,
}: {
  row: PriorityRow;
  place: number;
  now: Date;
  highlighted: boolean;
  onHighlight: (id: string) => void;
}): ReactNode {
  const newest = row.work.newest_event_at;
  return (
    <ListRow
      data-highlighted={highlighted ? "" : undefined}
      data-record-id={row.id}
      end={
        <span className="flex items-center gap-2 max-md:hidden">
          <WorkCounts row={row} />
          <Assignee login={row.owner === "" ? null : row.owner} />
          {newest === null ? null : <Time now={now} value={new Date(newest)} />}
        </span>
      }
      onPointerMove={() => onHighlight(row.id)}
      render={<PageLink page={routes.priorities.priority} params={{ id: row.id }} />}
      title={
        <span className="flex min-w-0 items-center gap-2">
          <Text className="shrink-0 tabular-nums" tone="muted">
            {place}
          </Text>
          <span className="min-w-0 truncate">{row.title}</span>
        </span>
      }
    />
  );
}
