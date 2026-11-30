import { ListRow } from "@legion/ui/blocks/list-row";
import { Button } from "@legion/ui/components/button";
import { StateGlyph, type StateShape } from "@legion/ui/components/state-glyph";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import { GripVerticalIcon } from "lucide-react";
import type { ReactNode } from "react";

import { NEVER_MOVED, type PriorityItem, usePriorityExcerpt } from "@/data/priority-list";
import { PriorityLink } from "@/parts/refs";

/** The parts of a row a reader shows or hides under Display, by upstream's column ids. */
export type RowPart =
  | "description"
  | "owner"
  | "in-flight"
  | "waiting"
  | "backlog"
  | "closed"
  | "newest";

/** Each count a row can show: its column, the field it reads, its header and its glyph. */
export const ROW_COUNTS = [
  { id: "in-flight", field: "inFlight", label: "Active", shape: { kind: "pie", level: 2 } },
  { id: "waiting", field: "waiting", label: "Triage, Todo", shape: { kind: "empty" } },
  { id: "backlog", field: "backlog", label: "Backlog, icebox", shape: { kind: "dashed" } },
  { id: "closed", field: "closed", label: "Closed, 7 days", shape: { kind: "check" } },
] as const satisfies readonly {
  id: RowPart;
  field: keyof PriorityItem;
  label: string;
  shape: StateShape;
}[];

/** A count with its glyph, named by its header; a count of 0 shows "0", muted. */
function CountGlyph({ label, shape, value }: { label: string; shape: StateShape; value: number }) {
  return (
    <span className="flex items-center gap-1" data-slot="priority-count">
      <StateGlyph label={`${label}: ${value}`} shape={shape} />
      <Text
        className="tabular-nums"
        data-zero={value === 0 ? "" : undefined}
        size="caption"
        tone={value === 0 ? "muted" : undefined}
      >
        {value}
      </Text>
    </span>
  );
}

/** When anything under the priority last moved, or "Never". */
function NewestEvent({ at, now }: { at: string | null; now: Date }) {
  return at === null ? (
    <Text size="caption" tone="muted">
      {NEVER_MOVED}
    </Text>
  ) : (
    <Time now={now} value={new Date(at)} />
  );
}

/** The grip a writer drags a row by, or moves it one place with the up and down arrows. */
function Grip({
  item,
  onDragStart,
  onDragEnd,
  onMove,
}: {
  item: PriorityItem;
  onDragStart: (id: string) => void;
  onDragEnd: () => void;
  onMove: (item: PriorityItem, by: -1 | 1) => void;
}) {
  return (
    <Button
      aria-label={`Move ${item.order} ${item.priority.title}: drag it, or press the up and down arrows`}
      className="-ml-1 cursor-grab text-muted-foreground active:cursor-grabbing"
      data-hit-area
      data-slot="priority-grip"
      draggable
      onDragEnd={onDragEnd}
      onDragStart={(event) => {
        // Firefox starts no drag that carries no data, so the drag carries the id it moves.
        event.dataTransfer.setData("text/plain", item.priority.id);
        event.dataTransfer.effectAllowed = "move";
        onDragStart(item.priority.id);
      }}
      onKeyDown={(event) => {
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
        // The arrows move the priority here, not the list's highlight.
        event.preventDefault();
        event.stopPropagation();
        onMove(item, event.key === "ArrowUp" ? -1 : 1);
      }}
      size="icon-xs"
      variant="ghost"
    >
      <GripVerticalIcon aria-hidden />
    </Button>
  );
}

/** What a row can do beyond opening its page: the drag of a writer, while the order shows. */
export interface RowMoves {
  dragging: string | undefined;
  onDragStart: (id: string) => void;
  onDragEnd: () => void;
  /** Lands the dragged row at this row's place. */
  onDrop: (onto: string) => void;
  onMove: (item: PriorityItem, by: -1 | 1) => void;
}

/**
 * A priority as one 36 px row, named "#N title": its place, its title and the start of its
 * description, then the counts of its work under their headers' names, its owner's words and its
 * newest event, each a part the reader shows or hides (`shown`). The whole row opens its page;
 * below 768 px the row keeps the place, the title and the newest event (LR2). `current` marks the
 * row its peek shows; a writer's row, while the list shows the order, has a grip at its left.
 */
export function PriorityListRow({
  item,
  now,
  highlighted,
  current = false,
  shown,
  moves,
  onHighlight,
}: {
  item: PriorityItem;
  now: Date;
  highlighted: boolean;
  current?: boolean;
  shown: ReadonlySet<RowPart>;
  /** The drag and the arrows, for a writer while the list shows the one order. */
  moves?: RowMoves;
  onHighlight: (id: string) => void;
}): ReactNode {
  const { priority } = item;
  const excerpt = usePriorityExcerpt(priority);
  const owner = priority.owner.trim();
  const dragging = moves?.dragging;
  const name = `${item.order} ${priority.title}`;
  return (
    <ListRow
      aria-current={current ? "true" : undefined}
      data-record-id={priority.id}
      data-selected={dragging === priority.id ? "" : undefined}
      end={
        <>
          <span className="flex items-center gap-3 max-md:hidden">
            {ROW_COUNTS.filter(({ id }) => shown.has(id)).map(({ id, field, label, shape }) => (
              <CountGlyph key={id} label={label} shape={shape} value={item[field]} />
            ))}
            {shown.has("owner") && owner !== "" ? (
              <Text
                className="max-w-40 truncate"
                data-slot="priority-owner"
                size="caption"
                tone="muted"
              >
                {owner}
              </Text>
            ) : null}
          </span>
          {shown.has("newest") ? <NewestEvent at={item.newest} now={now} /> : null}
          {excerpt.reads}
        </>
      }
      highlighted={highlighted}
      leading={
        moves === undefined ? undefined : (
          <Grip
            item={item}
            onDragEnd={moves.onDragEnd}
            onDragStart={moves.onDragStart}
            onMove={moves.onMove}
          />
        )
      }
      onDragOver={(event) => {
        if (dragging === undefined) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
      }}
      onDrop={(event) => {
        if (dragging === undefined) return;
        // The drag carries the id as text, which a browser would otherwise open as a search.
        event.preventDefault();
        if (dragging !== priority.id) moves?.onDrop(priority.id);
      }}
      onPointerMove={() => onHighlight(priority.id)}
      render={<PriorityLink aria-label={name} id={priority.id} />}
      title={
        <>
          <Text className="mr-2 tabular-nums" data-slot="priority-place" tone="muted">
            {item.order}
          </Text>
          {priority.title}
          {shown.has("description") && excerpt.text !== undefined && excerpt.text !== "" ? (
            <Text
              className="ml-2"
              data-slot="priority-excerpt"
              size="caption"
              title={excerpt.text}
              tone="muted"
            >
              {excerpt.text}
            </Text>
          ) : null}
        </>
      }
    />
  );
}
