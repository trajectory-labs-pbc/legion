import { Badge } from "@legion/ui/components/badge";
import { Button } from "@legion/ui/components/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@legion/ui/components/table";
import { Text } from "@legion/ui/components/text";
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from "lucide-react";
import type { ReactNode } from "react";

import type { MergeColour } from "@/data/delivery-display";
import {
  type DeliveryListRow,
  type DeliverySort,
  type DeliverySortId,
  nextSort,
} from "@/data/delivery-list";
import type { DeliveryDetail } from "./details";
import { MergeDot } from "./display";
import { minutesText } from "./measures";

/** The columns a person sorts by, in upstream's order, each with its header. */
const COLUMNS: readonly {
  readonly id: DeliverySortId;
  readonly label: string;
  readonly numeric?: boolean;
}[] = [
  { id: "merged", label: "Merged" },
  { id: "pr", label: "PR" },
  { id: "title", label: "Title" },
  { id: "issue", label: "Issue" },
  { id: "parentAgent", label: "Parent agent" },
  { id: "author", label: "Author" },
  { id: "size", label: "Size", numeric: true },
  { id: "deployed", label: "Deployed" },
  { id: "leadTime", label: "Lead time", numeric: true },
  { id: "rework", label: "Rework" },
];

const WHEN = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

/** A column's header: a button that sorts by it, and turns its sort round on a second press. */
function SortHead({
  column,
  sort,
  onSort,
}: {
  column: (typeof COLUMNS)[number];
  sort: DeliverySort;
  onSort: (sort: DeliverySort) => void;
}): ReactNode {
  const sorted = sort.id === column.id;
  const Arrow = !sorted ? ArrowUpDownIcon : sort.desc ? ArrowDownIcon : ArrowUpIcon;
  return (
    <TableHead
      aria-sort={sorted ? (sort.desc ? "descending" : "ascending") : undefined}
      numeric={column.numeric}
    >
      <Button
        className={sorted ? "text-foreground" : undefined}
        onClick={() => onSort(nextSort(sort, column.id))}
        size="sm"
        variant="ghost"
      >
        {column.label}
        <Arrow aria-hidden data-icon="inline-end" />
      </Button>
    </TableHead>
  );
}

/** A merge's cells, beside its value's colour: its PR opens its detail, and a deployed one's
 *  state opens the run that shipped it. The keys' highlight fills it, and the pointer moves the
 *  highlight to it. */
function ListRow({
  row,
  colour,
  record,
  highlighted,
  onHighlight,
  onDetail,
}: {
  row: DeliveryListRow;
  colour: MergeColour;
  /** Its id in the page's record list. */
  record: string;
  highlighted: boolean;
  onHighlight: (record: string) => void;
  onDetail: (detail: DeliveryDetail) => void;
}): ReactNode {
  const { pr } = row;
  const runId = pr.deploy_run;
  return (
    <TableRow
      // The highlight alone fills the row, as `ListRow`'s does: the pointer moves it.
      className={highlighted ? "bg-secondary" : "in-data-[slot=table-body]:hover:bg-transparent"}
      data-record-id={record}
      onPointerMove={() => onHighlight(record)}
    >
      <TableCell>
        <MergeDot colour={colour} />
      </TableCell>
      <TableCell className="tabular-nums">
        {row.mergedMs === undefined ? null : WHEN.format(row.mergedMs)}
      </TableCell>
      <TableCell>
        <Button
          aria-label={`Details of ${row.prLabel}`}
          onClick={() => onDetail({ kind: "pr", id: pr.id })}
          size="sm"
          variant="link"
        >
          {row.prLabel}
        </Button>
      </TableCell>
      <TableCell className="max-w-80 truncate" title={pr.title}>
        {pr.title}
      </TableCell>
      <TableCell>
        <Text tone={row.issueSort === undefined ? "muted" : "default"}>{row.issueLabel}</Text>
      </TableCell>
      <TableCell className="max-w-40 truncate" title={row.parentAgentLabel}>
        <Text tone={row.parentAgentSort === undefined ? "muted" : "default"}>
          {row.parentAgentLabel}
        </Text>
      </TableCell>
      <TableCell>{pr.author}</TableCell>
      <TableCell numeric>
        {pr.additions === null || pr.deletions === null ? null : (
          <>
            +{pr.additions} <Text tone="danger">−{pr.deletions}</Text>
          </>
        )}
      </TableCell>
      <TableCell>
        {runId === null ? (
          row.deployedLabel
        ) : (
          <Button
            aria-label={`Details of deploy run #${runId}`}
            onClick={() => onDetail({ kind: "run", id: runId })}
            size="sm"
            variant="link"
          >
            {row.deployedLabel}
          </Button>
        )}
        {row.deployedMs === undefined ? null : (
          <Text className="tabular-nums" tone="muted">
            {" "}
            {WHEN.format(row.deployedMs)}
          </Text>
        )}
      </TableCell>
      <TableCell numeric>
        {row.leadTimeMinutes === undefined ? null : minutesText(row.leadTimeMinutes)}
      </TableCell>
      <TableCell>{pr.rework ? <Badge variant="outline">Rework</Badge> : null}</TableCell>
    </TableRow>
  );
}

/**
 * The window's merges as upstream's list: a table a person sorts by any column, the newest merge
 * first until they do, each merge in its value's colour. A merge's PR opens its detail, and a
 * deployed one's state opens the run that shipped it. The sort is the page's state, as upstream's
 * is the list's, not the address's.
 */
export function DeliveryList({
  rows,
  sort,
  onSort,
  colourOf,
  colourKey,
  recordOf,
  highlighted,
  onHighlight,
  onDetail,
  empty,
}: {
  /** The merges, in `sort`'s order. */
  rows: readonly DeliveryListRow[];
  sort: DeliverySort;
  onSort: (sort: DeliverySort) => void;
  colourOf: (value: string) => MergeColour;
  /** A merge's value for the display's facet. */
  colourKey: (row: DeliveryListRow) => string;
  /** A merge's id in the page's record list. */
  recordOf: (row: DeliveryListRow) => string;
  /** The record the keys' highlight is on. */
  highlighted: string | undefined;
  onHighlight: (record: string) => void;
  onDetail: (detail: DeliveryDetail) => void;
  /** What the list says with no merge. */
  empty: string;
}): ReactNode {
  if (rows.length === 0) {
    return (
      <Text render={<p />} tone="muted">
        {empty}
      </Text>
    );
  }
  return (
    <Table aria-label="Merges" className="min-w-[72rem]">
      <TableHeader>
        <TableRow>
          <TableHead>
            <span className="sr-only">Colour</span>
          </TableHead>
          {COLUMNS.map((column) => (
            <SortHead column={column} key={column.id} onSort={onSort} sort={sort} />
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <ListRow
            colour={colourOf(colourKey(row))}
            highlighted={recordOf(row) === highlighted}
            key={row.pr.id}
            onDetail={onDetail}
            onHighlight={onHighlight}
            record={recordOf(row)}
            row={row}
          />
        ))}
      </TableBody>
    </Table>
  );
}
