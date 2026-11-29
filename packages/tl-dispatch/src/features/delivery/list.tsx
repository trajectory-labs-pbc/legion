import { Badge } from "@legion/ui/components/badge";
import { Button } from "@legion/ui/components/button";
import { TableCell, TableHead, TableRow } from "@legion/ui/components/table";
import { Text } from "@legion/ui/components/text";
import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from "lucide-react";
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import type { DeliveryTimelineWithMeasures } from "@/data/delivery";
import type { MergeColour } from "@/data/delivery-display";
import {
  DEFAULT_SORT,
  type DeliveryListRow,
  type DeliverySort,
  type DeliverySortId,
  deliveryRows,
  nextSort,
  ROW_HEIGHT_PX,
  scrollTopToShowRow,
  sortedRows,
  visibleRowRange,
} from "@/data/delivery-list";
import { PullRequestLink } from "@/parts/refs";
import type { DeliveryDetail } from "./details";
import { MergeDot } from "./display";
import { minutesText } from "./measures";

type ColumnId = "colour" | DeliverySortId;

/** The columns in upstream's order, each with its header and upstream's width, shared by the
 *  header and the rows so the rows' cells line up; Title takes the rest. */
const COLUMNS: readonly {
  readonly id: ColumnId;
  readonly label: string;
  readonly width: string;
  readonly numeric?: boolean;
}[] = [
  { id: "colour", label: "Colour", width: "w-5 shrink-0" },
  { id: "merged", label: "Merged", width: "w-28 shrink-0" },
  { id: "pr", label: "PR", width: "w-24 shrink-0" },
  { id: "title", label: "Title", width: "min-w-32 flex-1" },
  { id: "issue", label: "Issue", width: "w-40 shrink-0" },
  { id: "parentAgent", label: "Parent agent", width: "w-28 shrink-0" },
  { id: "author", label: "Author", width: "w-29 shrink-0" },
  { id: "size", label: "Size", width: "w-22 shrink-0", numeric: true },
  { id: "deployed", label: "Deployed", width: "w-41 shrink-0" },
  { id: "leadTime", label: "Lead time", width: "w-21 shrink-0", numeric: true },
  { id: "rework", label: "Rework", width: "w-18 shrink-0" },
];

const WHEN = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

/** A cell laid out as a flex item of its row, at its column's width. */
const cellClass = (width: string) => cn("flex min-w-0 items-center", width);

/** A column's header: a button that sorts by it, and turns its sort round on a second press. */
function SortHead({
  column,
  id,
  sort,
  onSort,
}: {
  column: (typeof COLUMNS)[number];
  id: DeliverySortId;
  sort: DeliverySort;
  onSort: (sort: DeliverySort) => void;
}): ReactNode {
  const sorted = sort.id === id;
  const Arrow = !sorted ? ArrowUpDownIcon : sort.desc ? ArrowDownIcon : ArrowUpIcon;
  return (
    <TableHead
      aria-sort={sorted ? (sort.desc ? "descending" : "ascending") : undefined}
      className={cn(cellClass(column.width), column.numeric && "justify-end")}
      numeric={column.numeric}
    >
      <Button
        className={sorted ? "text-foreground" : undefined}
        onClick={() => onSort(nextSort(sort, id))}
        size="xs"
        variant="ghost"
      >
        {column.label}
        <Arrow aria-hidden data-icon="inline-end" />
      </Button>
    </TableHead>
  );
}

/** A merge's cell for one column. Its PR goes to the pull request, and a deployed merge's state
 *  opens the run that shipped it; neither press reaches the row. */
function Cell({
  id,
  row,
  colour,
  onDetail,
}: {
  id: ColumnId;
  row: DeliveryListRow;
  colour: MergeColour;
  onDetail: (detail: DeliveryDetail) => void;
}): ReactNode {
  const { pr } = row;
  switch (id) {
    case "colour":
      return <MergeDot colour={colour} />;
    case "merged":
      return row.mergedMs === undefined ? null : (
        <span className="truncate tabular-nums">{WHEN.format(row.mergedMs)}</span>
      );
    case "pr":
      return (
        <PullRequestLink
          className="truncate underline-offset-4 hover:underline"
          onClick={(event) => event.stopPropagation()}
          url={pr.url}
        >
          {row.prLabel}
        </PullRequestLink>
      );
    case "title":
      return (
        <span className="truncate" title={pr.title}>
          {pr.title}
        </span>
      );
    case "issue":
      return (
        <Text className="truncate" tone={row.issueSort === undefined ? "muted" : "default"}>
          {row.issueLabel}
        </Text>
      );
    case "parentAgent":
      return (
        <Text
          className="truncate"
          title={row.parentAgentLabel}
          tone={row.parentAgentSort === undefined ? "muted" : "default"}
        >
          {row.parentAgentLabel}
        </Text>
      );
    case "author":
      return <span className="truncate">{pr.author}</span>;
    case "size":
      return pr.additions === null || pr.deletions === null ? null : (
        <span>
          +{pr.additions} <Text tone="danger">−{pr.deletions}</Text>
        </span>
      );
    case "deployed": {
      const runId = pr.deploy_run;
      return (
        <span className="truncate">
          {runId === null ? (
            row.deployedLabel
          ) : (
            <button
              aria-label={`Open deploy run #${runId}`}
              className="underline underline-offset-4"
              onClick={(event) => {
                event.stopPropagation();
                onDetail({ kind: "run", id: runId });
              }}
              type="button"
            >
              {row.deployedLabel}
            </button>
          )}
          {row.deployedMs === undefined ? null : (
            <Text className="tabular-nums" tone="muted">
              {" "}
              {WHEN.format(row.deployedMs)}
            </Text>
          )}
        </span>
      );
    }
    case "leadTime":
      return row.leadTimeMinutes === undefined ? null : (
        <span title="Merge to production">{minutesText(row.leadTimeMinutes)}</span>
      );
    case "rework":
      return pr.rework ? <Badge variant="outline">Rework</Badge> : null;
  }
}

/**
 * The window's merges as upstream's list: a table a person sorts by any column, the newest merge
 * first until they do, each merge in its value's colour, in a box of its own that scrolls. Only
 * the rows in view are drawn, each `ROW_HEIGHT_PX` tall. A row opens its merge's detail; its PR
 * goes to the pull request, and a deployed merge's state opens the run that shipped it. The rows
 * are one stop of the Tab key: the arrows move between them, Home and End go to the ends, and
 * Enter opens the row. The sort is the list's own, as upstream's is, not the address's.
 */
export function DeliveryList({
  data,
  colourOf,
  colourKey,
  selected,
  onDetail,
}: {
  data: DeliveryTimelineWithMeasures;
  colourOf: (value: string) => MergeColour;
  /** A merge's value for the display's facet. */
  colourKey: (row: DeliveryListRow) => string;
  /** The pull request whose detail is open. */
  selected?: string;
  onDetail: (detail: DeliveryDetail) => void;
}): ReactNode {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [sort, setSort] = useState<DeliverySort>(DEFAULT_SORT);
  const [scrollTop, setScrollTop] = useState(0);
  // Unmeasured, on the first render or in a DOM with no layout, the box is the window's height.
  const [viewport, setViewport] = useState(() => window.innerHeight);
  // The row in the tab order, and whether a key just moved it, so the render that draws it also
  // moves the focus there.
  const [focusIndex, setFocusIndex] = useState(0);
  const focusPending = useRef(false);
  // One scroll update a frame: a fling sends scroll events faster than React renders.
  const scrollFrame = useRef<number | null>(null);
  const rows = useMemo(() => sortedRows(deliveryRows(data), sort), [data, sort]);
  const active = Math.min(focusIndex, Math.max(0, rows.length - 1));

  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (element === null) return;
    const measure = () => {
      if (element.clientHeight > 0) setViewport(element.clientHeight);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(
    () => () => {
      if (scrollFrame.current !== null) window.cancelAnimationFrame(scrollFrame.current);
    },
    []
  );
  useLayoutEffect(() => {
    if (!focusPending.current) return;
    focusPending.current = false;
    scrollRef.current
      ?.querySelector<HTMLElement>(`tbody tr[aria-rowindex="${active + 2}"]`)
      ?.focus({ preventScroll: true });
  });

  const { first, last } = visibleRowRange(scrollTop, viewport, rows.length);
  const moveFocus = (index: number) => {
    const target = Math.min(rows.length - 1, Math.max(0, index));
    const element = scrollRef.current;
    const top = scrollTopToShowRow(target, element?.scrollTop ?? scrollTop, viewport);
    if (element !== null) element.scrollTop = top;
    setScrollTop(top);
    setFocusIndex(target);
    focusPending.current = true;
  };

  return (
    <div
      className="max-h-[70dvh] overflow-auto"
      data-slot="delivery-list"
      onScroll={(event) => {
        const element = event.currentTarget;
        if (scrollFrame.current !== null) return;
        scrollFrame.current = window.requestAnimationFrame(() => {
          scrollFrame.current = null;
          setScrollTop(element.scrollTop);
        });
      }}
      ref={scrollRef}
    >
      <table
        aria-label="Merges"
        aria-rowcount={rows.length + 1}
        className={textVariants({ size: "caption", className: "grid min-w-[72rem]" })}
      >
        <thead className="sticky top-0 z-10 grid bg-card">
          <TableRow aria-rowindex={1} className="flex w-full border-b">
            {COLUMNS.map((column) =>
              column.id === "colour" ? (
                <TableHead className={cellClass(column.width)} key={column.id}>
                  <span className="sr-only">{column.label}</span>
                </TableHead>
              ) : (
                <SortHead
                  column={column}
                  id={column.id}
                  key={column.id}
                  onSort={setSort}
                  sort={sort}
                />
              )
            )}
          </TableRow>
        </thead>
        {/* The body's top padding is every row's room; each row drawn sits over its own. */}
        <tbody
          className="relative grid"
          data-slot="table-body"
          style={{ paddingTop: rows.length * ROW_HEIGHT_PX }}
        >
          {rows.slice(first, last).map((row, offset) => {
            const index = first + offset;
            const open = () => onDetail({ kind: "pr", id: row.pr.id });
            return (
              <TableRow
                aria-rowindex={index + 2}
                aria-selected={row.pr.id === selected}
                className="absolute left-0 flex h-list-row-1 w-full items-center border-b outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
                key={row.pr.id}
                onClick={() => {
                  setFocusIndex(index);
                  open();
                }}
                onKeyDown={(event) => {
                  const next: Record<string, number> = {
                    ArrowDown: index + 1,
                    ArrowUp: index - 1,
                    Home: 0,
                    End: rows.length - 1,
                  };
                  const target = next[event.key];
                  if (target !== undefined) {
                    event.preventDefault();
                    moveFocus(target);
                    return;
                  }
                  // Only the row itself: Enter on a link or a button in it is that control's.
                  if (event.key === "Enter" && event.target === event.currentTarget) open();
                }}
                style={{ top: index * ROW_HEIGHT_PX }}
                tabIndex={index === active ? 0 : -1}
              >
                {COLUMNS.map((column) => (
                  <TableCell
                    className={cn(cellClass(column.width), column.numeric && "justify-end")}
                    key={column.id}
                    numeric={column.numeric}
                  >
                    <Cell
                      colour={colourOf(colourKey(row))}
                      id={column.id}
                      onDetail={onDetail}
                      row={row}
                    />
                  </TableCell>
                ))}
              </TableRow>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
