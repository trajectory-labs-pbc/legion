import { ListView } from "@legion/ui/blocks/list-view";
import { EmptyState } from "@legion/ui/blocks/states";
import { TargetIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import { type PriorityRow, usePriorities } from "@/data/priority";
import { usePageNavigate, usePageSearch } from "@/navigation/hooks";
import { routes } from "@/navigation/routes";
import { ReadView } from "@/parts/read-view";
import { Peek, useRecordList } from "@/parts/record-list";
import { ViewHeader } from "@/parts/view-header";
import { useDocumentTitle } from "@/upstream/shell";
import { PriorityBody, PriorityProperties } from "./details";
import { PriorityListRow } from "./row";

/** The priority the peek shows, with its place. */
function PriorityPeek({ row, place }: { row: PriorityRow; place: number }): ReactNode {
  return (
    <Peek properties={<PriorityProperties place={place} row={row} stacked />} title={row.title}>
      <PriorityBody row={row} />
    </Peek>
  );
}

/** The ranked list of rows, with one highlight for the pointer and the keys. */
function PriorityList({ rows, item }: { rows: PriorityRow[]; item: string | undefined }) {
  const navigate = usePageNavigate();
  const shown = rows.findIndex((row) => row.id === item);
  const peekRow = rows[shown];
  const peeked = peekRow?.id;
  const [now] = useState(() => new Date());
  const { highlighted, highlight } = useRecordList({
    ids: rows.map((row) => row.id),
    peeked,
    onOpen: (id) => navigate(routes.priorities.priority, { params: { id } }),
    onPeek: (id) =>
      navigate(routes.priorities.list, {
        search: id === undefined ? {} : { item: id },
        replace: true,
      }),
  });
  return (
    <div className="relative flex min-h-0 flex-1">
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        <ListView
          aria-label="Priorities"
          groups={[
            {
              key: "priorities",
              rows: rows.map((row, index) => ({
                key: row.id,
                node: (
                  <PriorityListRow
                    current={row.id === peeked}
                    highlighted={row.id === highlighted}
                    now={now}
                    onHighlight={highlight}
                    place={index + 1}
                    row={row}
                  />
                ),
              })),
            },
          ]}
        />
      </div>
      {peekRow === undefined ? null : <PriorityPeek place={shown + 1} row={peekRow} />}
    </div>
  );
}

/** `/priorities`: every live priority in the one order, and a peek on the one `?item=` names. */
export function PrioritiesPage(): ReactNode {
  useDocumentTitle("Priorities · Dispatch");
  const read = usePriorities();
  const { item } = usePageSearch(routes.priorities.list);
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <ViewHeader
        count={read.state === "ready" ? read.data.length : undefined}
        title="Priorities"
      />
      <ReadView
        empty={
          <EmptyState
            description="A priority ranks the work that advances it."
            icon={<TargetIcon />}
            title="No priorities yet"
          />
        }
        isEmpty={(rows) => rows.length === 0}
        noun="the priorities"
        read={read}
      >
        {(rows) => <PriorityList item={item} rows={rows} />}
      </ReadView>
    </section>
  );
}
export { PriorityPage } from "./priority-page";
