import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  createAlertDialogHandle,
} from "@legion/ui/components/alert-dialog";
import { Button } from "@legion/ui/components/button";
import { Fact, FactList } from "@legion/ui/components/fact";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@legion/ui/components/table";
import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { Fragment, type ReactNode, type RefObject, useRef, useState } from "react";
import { ReadFailure, readFailureOf, refreshFailureOf } from "@/data/read-failure";
import { type Revocable, type Revoke, refusedNote } from "@/data/revocable";
import { WriteFailure } from "@/data/write-failure";
import { TableSkeleton } from "@/loading/table-skeleton";
import {
  type FocusFallback,
  firstUsable,
  MD_VIEWPORT_QUERY,
  useFocusKeeper,
  useMediaQuery,
} from "@/upstream/shell";
import { PhoneRows, RowSheet } from "./row-sheet";

/** One column: its header, what a row shows under it, and the cell's own classes, such as a
 *  width. The first column names the row. */
export interface RevocableColumn<Row> {
  header: string;
  cell: (row: Row) => ReactNode;
  className?: string;
}

/** What a Revoke asks before it sends. */
export interface RevokeQuestion {
  title: string;
  description: string;
}

const MUTED = textVariants({ tone: "muted" });

const rowOf = (revoke: HTMLElement | null | undefined) => Number(revoke?.dataset.rowRevoke ?? 0);

/** Where the focus goes once a revoked row takes its Revoke away: the Revoke now drawn in row `at`
 *  (the next row's), else the nearest one before it, else `above`. */
function afterRevoke(root: HTMLElement | null, above: HTMLElement | null, at = 0) {
  const revokes = [...(root?.querySelectorAll<HTMLElement>("[data-row-revoke]") ?? [])];
  const before = revokes.filter((revoke) => rowOf(revoke) < at).reverse();
  return firstUsable(...revokes.filter((revoke) => rowOf(revoke) >= at), ...before, above);
}

/** A row's Revoke: it waits while another row's revoke is out, and asks first when `ask` is set. */
function RevokeButton<Row>({
  ask,
  label,
  place,
  revoke,
  row,
  pending,
}: {
  ask: ReturnType<typeof createAlertDialogHandle<Row>> | undefined;
  label: string;
  /** The row's place in the list, which the focus reads once the row goes. */
  place: number;
  revoke: Revoke<Row>;
  row: Row;
  pending: boolean;
}): ReactNode {
  const props = {
    "aria-label": label,
    "data-row-revoke": place,
    disabled: revoke.pending !== undefined && !pending,
    loading: pending,
    size: "sm",
    variant: "outline",
  } as const;
  if (ask === undefined) {
    return (
      <Button {...props} onClick={() => revoke.send(row)}>
        Revoke
      </Button>
    );
  }
  return (
    <AlertDialogTrigger handle={ask} payload={row} render={<Button {...props} />}>
      Revoke
    </AlertDialogTrigger>
  );
}

/**
 * A list of what the viewer has given, one row each with its Revoke, as a table on the panel
 * (SU3). Every Revoke waits while one revoke is out; a refused revoke says why under its row, and
 * goes once that row leaves the list. A row nobody may revoke shows why (`unrevocable`) where its
 * Revoke would be, so the page offers no button that can only fail. When a revoked row goes, the
 * focus moves to the next row's Revoke, else the one before it, else to `above`. Below 768 px
 * the table is a list of one-line rows, each its `title` and its last column (LR2), and a press
 * opens the row's details in a sheet: its other columns, and its Revoke.
 */
export function RevocableTable<Row>({
  above,
  columns,
  empty,
  list,
  noun,
  question,
  rowKey,
  rowName,
  title,
  unrevocable,
}: {
  /** Where the focus goes once the last Revoke has gone, such as a control above the table. */
  above?: RefObject<HTMLElement | null>;
  columns: readonly RevocableColumn<Row>[];
  /** The one row of an empty list. */
  empty: string;
  list: Revocable<Row>;
  /** The list as a failure names it: `grants`. */
  noun: string;
  /** What a Revoke asks first, when it does. */
  question?: (row: Row) => RevokeQuestion;
  rowKey: (row: Row) => string;
  /** The row as the revoke's sentences name it: `your sign-in on devbox`. */
  rowName: (row: Row) => string;
  /** The row's short name, for its line below 768 px and its sheet's title: `devbox`. */
  title: (row: Row) => string;
  unrevocable?: (row: Row) => string | null;
}): ReactNode {
  const { read, revoke } = list;
  const wide = useMediaQuery(MD_VIEWPORT_QUERY);
  // The row whose details the sheet shows, below 768 px.
  const [openKey, setOpenKey] = useState<string | undefined>(undefined);
  const [ask] = useState(() =>
    question === undefined ? undefined : createAlertDialogHandle<Row>()
  );
  const root = useRef<HTMLDivElement>(null);
  const fallbacks: readonly FocusFallback[] = [
    // The gone row keeps its Revoke, which names the place it stood in.
    ({ lost, root: region }) => {
      const gone = lost.closest("tr")?.querySelector<HTMLElement>("[data-row-revoke]");
      return afterRevoke(region, above?.current ?? null, rowOf(gone));
    },
  ];
  useFocusKeeper(root, fallbacks);
  const listed = (row: Row) => read.data?.some((other) => rowKey(other) === rowKey(row)) === true;
  const span = columns.length + 1;
  const fault = readFailureOf(read);
  const refreshFault = refreshFailureOf(read);
  const headings = columns.map((column) => column.header);
  // Mounted from the first draw, and kept by its key once the rows come, so the rows' triggers
  // mount on a dialog whose state holds still.
  const dialog =
    ask === undefined || question === undefined ? null : (
      <AlertDialog handle={ask} key="question">
        {({ payload: row }) =>
          row === undefined ? null : (
            <AlertDialogContent
              finalFocus={() => listed(row) || afterRevoke(root.current, above?.current ?? null)}
            >
              <AlertDialogHeader>
                <AlertDialogTitle>{question(row).title}</AlertDialogTitle>
                <AlertDialogDescription>{question(row).description}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => revoke.send(row)} variant="destructive">
                  Revoke
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          )
        }
      </AlertDialog>
    );
  if (read.data === undefined) {
    return (
      <div ref={root}>
        {fault === undefined ? (
          <TableSkeleton headings={[...headings, ""]} label={`Loading ${noun}`} />
        ) : (
          <ReadFailure fault={fault} noun={noun} />
        )}
        {dialog}
      </div>
    );
  }
  const { refused } = revoke;
  const action = (row: Row, place: number): ReactNode => {
    const why = unrevocable?.(row) ?? null;
    return why === null ? (
      <RevokeButton
        ask={ask}
        label={`Revoke ${rowName(row)}`}
        place={place}
        pending={revoke.pending !== undefined && rowKey(revoke.pending) === rowKey(row)}
        revoke={revoke}
        row={row}
      />
    ) : (
      <span className={textVariants({ size: "caption", tone: "muted" })}>{why}</span>
    );
  };
  const refusal = (row: Row): ReactNode =>
    refused !== undefined && rowKey(refused) === rowKey(row) ? (
      <WriteFailure
        anew="Pressing Revoke again sends a new revoke."
        error={revoke.error}
        refused={(error) => refusedNote(`revoke ${rowName(refused)}`, error)}
        what={`the revoke of ${rowName(refused)}`}
      />
    ) : null;
  if (!wide) {
    const rows = read.data;
    const place = rows.findIndex((row) => rowKey(row) === openKey);
    const opened = rows[place];
    const last = columns.at(-1);
    return (
      <div className="flex flex-col gap-3" ref={root}>
        {refreshFault === undefined ? null : (
          <ReadFailure fault={refreshFault} noun={`the latest ${noun}`} />
        )}
        <PhoneRows
          empty={empty}
          end={(row) => (last === undefined ? null : last.cell(row))}
          label={noun}
          name={title}
          onOpen={(row) => setOpenKey(rowKey(row))}
          rowKey={rowKey}
          rows={rows}
        />
        {/* Open while its row is listed: a revoked row's sheet closes with it. */}
        <RowSheet
          onClose={() => setOpenKey(undefined)}
          open={opened !== undefined}
          title={opened === undefined ? "" : title(opened)}
        >
          {opened === undefined ? null : (
            <>
              <FactList className="sm:grid-cols-1">
                {columns.map((column) => (
                  <Fact key={column.header} label={column.header}>
                    {column.cell(opened)}
                  </Fact>
                ))}
              </FactList>
              <div className="flex">{action(opened, place)}</div>
              {refusal(opened)}
            </>
          )}
        </RowSheet>
        {dialog}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3" ref={root}>
      {refreshFault === undefined ? null : (
        <ReadFailure fault={refreshFault} noun={`the latest ${noun}`} />
      )}
      <Table>
        <TableHeader>
          <TableRow>
            {headings.map((heading) => (
              <TableHead key={heading} scope="col">
                {heading}
              </TableHead>
            ))}
            <TableHead scope="col">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {read.data.length === 0 ? (
            <TableRow>
              <TableCell className={MUTED} colSpan={span}>
                {empty}
              </TableCell>
            </TableRow>
          ) : (
            read.data.map((row, place) => {
              const key = rowKey(row);
              const note = refusal(row);
              return (
                <Fragment key={key}>
                  <TableRow>
                    {columns.map((column, index) => (
                      <TableCell
                        className={textVariants(
                          index === 0
                            ? {
                                className: cn("whitespace-normal", column.className),
                                weight: "medium",
                              }
                            : {
                                className: cn("whitespace-normal", column.className),
                                tone: "muted",
                              }
                        )}
                        key={column.header}
                      >
                        {column.cell(row)}
                      </TableCell>
                    ))}
                    <TableCell className="text-right">{action(row, place)}</TableCell>
                  </TableRow>
                  {note === null ? null : (
                    <TableRow>
                      <TableCell className="whitespace-normal" colSpan={span}>
                        {note}
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              );
            })
          )}
        </TableBody>
      </Table>
      {dialog}
    </div>
  );
}
