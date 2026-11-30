import { ListView } from "@legion/ui/blocks/list-view";
import { EmptyState } from "@legion/ui/blocks/states";
import { Button } from "@legion/ui/components/button";
import { SearchXIcon, TargetIcon } from "lucide-react";
import { type ReactNode, useCallback, useState } from "react";

import {
  NOTHING_KEPT,
  type PrioritiesPageFacts,
  type PriorityItem,
  type PriorityView,
  rankMove,
  textWriteLabel,
  usedOn,
  type usePriorityWrites,
  viewRows,
} from "@/data/priority-list";
import { useAddressSearch, usePageNavigate } from "@/navigation/hooks";
import { routes } from "@/navigation/routes";
import { useRecordList } from "@/parts/record-list";
import { KeptNotice } from "./kept-notice";
import { PriorityListPeek } from "./list-peek";
import { NewPriorityForm } from "./new-priority";
import { PriorityListRow, type RowMoves, type RowPart } from "./row";

type Writes = ReturnType<typeof usePriorityWrites>;

/**
 * The priorities in the view the address names: the reader's own texts kept for a description
 * no editor shows, the new priority's form while it is open, then the rows, with the peek beside
 * them. A writer drags a row by its grip while the list shows the one order, ascending.
 */
export function PriorityOrder({
  facts,
  view,
  shown,
  writes,
  adding,
  onAdding,
}: {
  facts: PrioritiesPageFacts;
  view: PriorityView;
  shown: ReadonlySet<RowPart>;
  writes: Writes;
  adding: boolean;
  onAdding: (adding: boolean) => void;
}): ReactNode {
  const navigate = usePageNavigate();
  const [params, write] = useAddressSearch();
  const [now] = useState(() => new Date());
  const [dragging, setDragging] = useState<string>();
  const { items } = facts;
  const rows = viewRows(items, view);
  const item = params.get("item") ?? undefined;
  const peekItem = rows.find((one) => one.priority.id === item);
  const order = items.map((one) => one.priority.id);
  const { canWrite, describe, keep, keeping, kept, keptMadeOn, patch, add } = writes;
  const { highlighted, highlight } = useRecordList({
    ids: rows.map((one) => one.priority.id),
    peeked: peekItem?.priority.id,
    onOpen: (id) => navigate(routes.priorities.priority, { params: { id } }),
    onPeek: (id) => {
      const next = new URLSearchParams(params);
      if (id === undefined) next.delete("item");
      else next.set("item", id);
      write(next);
    },
  });
  const move = useCallback(
    (moved: PriorityItem, onto: string) => {
      const rank = rankMove(order, moved.priority.id, onto);
      if (rank === undefined) return;
      patch.mutate({
        id: moved.priority.id,
        input: { rank },
        label: `Move the priority “${moved.priority.title}” in the order`,
      });
    },
    [order, patch.mutate]
  );
  const onDescribe = (one: PriorityItem, text: string, from: string, on: string) =>
    describe(
      one.priority.id,
      text,
      from,
      on,
      textWriteLabel("description", one.priority.title, text)
    );
  // A drag writes the place the reader sees: under another sort or a search, a drop would land
  // somewhere else, so no grip is drawn.
  const reorders =
    canWrite && view.sort.id === "order" && !view.sort.desc && view.search.trim() === "";
  const moves: RowMoves | undefined = reorders
    ? {
        dragging,
        onDragStart: setDragging,
        onDragEnd: () => setDragging(undefined),
        onDrop: (onto) => {
          const moved = items.find((one) => one.priority.id === dragging);
          setDragging(undefined);
          if (moved !== undefined) move(moved, onto);
        },
        onMove: (moved, by) => {
          const onto = order[order.indexOf(moved.priority.id) + by];
          if (onto !== undefined) move(moved, onto);
        },
      }
    : undefined;
  // The reader's descriptions kept for a priority whose editor is not drawn, above the list: one
  // used there is written over the description the page reads, made on what its own write was.
  const undrawn = keeping.flatMap(({ id }) => {
    if (id === peekItem?.priority.id) return [];
    const one = items.find((candidate) => candidate.priority.id === id);
    if (one === undefined) return [];
    const mine = kept(id, "description", one.priority.description);
    return mine.length === 0 ? [] : [{ one, mine }];
  });

  const form = adding ? (
    <NewPriorityForm onAdd={(title) => add.mutate({ title })} onClose={() => onAdding(false)} />
  ) : null;
  const notices =
    undrawn.length === 0 ? null : (
      <div className="flex flex-col gap-2 px-gutter py-2" data-slot="kept-notices">
        {undrawn.map(({ one, mine }) => (
          <KeptNotice
            key={one.priority.id}
            label={`Description of ${one.order}`}
            mine={mine}
            onKeepTheirs={() => keep(one.priority.id, "description", NOTHING_KEPT)}
            onUse={(text) => {
              const { description, id } = one.priority;
              const known = usedOn(text, mine, (each) => keptMadeOn(id, "description", each));
              keep(id, "description", NOTHING_KEPT);
              void onDescribe(one, text, description, known ?? description);
            }}
          />
        ))}
      </div>
    );

  if (items.length === 0) {
    return (
      <>
        {form}
        <EmptyState
          action={
            canWrite && !adding ? (
              <Button onClick={() => onAdding(true)} size="sm" variant="outline">
                New priority
              </Button>
            ) : undefined
          }
          description={facts.empty}
          icon={<TargetIcon />}
          title="No priorities yet"
        />
      </>
    );
  }
  return (
    <div className="relative flex min-h-0 flex-1">
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        {notices}
        {form}
        {rows.length === 0 ? (
          <EmptyState
            description="No priorities match these filters."
            icon={<SearchXIcon />}
            title="No matches"
          />
        ) : (
          <ListView
            aria-label="Priorities"
            groups={[
              {
                key: "priorities",
                rows: rows.map((one) => ({
                  key: one.priority.id,
                  node: (
                    <PriorityListRow
                      current={one.priority.id === peekItem?.priority.id}
                      highlighted={one.priority.id === highlighted}
                      item={one}
                      moves={moves}
                      now={now}
                      onHighlight={highlight}
                      shown={shown}
                    />
                  ),
                })),
              },
            ]}
          />
        )}
      </div>
      {peekItem === undefined ? null : (
        <PriorityListPeek
          item={peekItem}
          writes={{
            canWrite,
            kept: kept(peekItem.priority.id, "description", peekItem.priority.description),
            keptMadeOn: (text) => keptMadeOn(peekItem.priority.id, "description", text),
            onKeptChange: (texts) => keep(peekItem.priority.id, "description", texts),
            onSave: (next, from, on) => onDescribe(peekItem, next, from, on),
          }}
        />
      )}
    </div>
  );
}
