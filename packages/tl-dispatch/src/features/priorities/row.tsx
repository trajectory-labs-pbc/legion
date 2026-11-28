import { ListRow } from "@legion/ui/blocks/list-row";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import type { ReactNode } from "react";

import type { PriorityRow } from "@/data/priority";
import { Assignee } from "@/parts/issue-row";
import { PriorityLink } from "@/parts/refs";
import { WorkCounts } from "./details";

/**
 * A priority as one 36 px row: its place in the leading slot, its title, then its work's counts,
 * its owner and its newest event. The whole row opens its page; below 768 px the row keeps the
 * place, the title and the newest event (LR13). `current` marks the row its peek shows.
 */
export function PriorityListRow({
  row,
  place,
  now,
  highlighted,
  current = false,
  onHighlight,
}: {
  row: PriorityRow;
  place: number;
  now: Date;
  highlighted: boolean;
  current?: boolean;
  onHighlight: (id: string) => void;
}): ReactNode {
  const newest = row.work.newest_event_at;
  return (
    <ListRow
      aria-current={current ? "true" : undefined}
      data-record-id={row.id}
      end={
        <>
          <span className="flex items-center gap-2 max-md:hidden">
            <WorkCounts row={row} />
            <Assignee login={row.owner === "" ? null : row.owner} />
          </span>
          {newest === null ? null : <Time now={now} value={new Date(newest)} />}
        </>
      }
      highlighted={highlighted}
      leading={
        // Right-aligned in the slot, so the places line up by their last digit (LR13).
        <Text className="w-4 text-right tabular-nums" data-slot="priority-place" tone="muted">
          {place}
        </Text>
      }
      onPointerMove={() => onHighlight(row.id)}
      render={<PriorityLink id={row.id} />}
      title={row.title}
    />
  );
}
