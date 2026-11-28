import { GroupHeaderSkeleton, ListRowSkeleton } from "@legion/ui/blocks/list-row-skeleton";
import { RecordHeaderSkeleton } from "@legion/ui/blocks/record-header";
import { LoadingState } from "@legion/ui/blocks/states";
import { Skeleton } from "@legion/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@legion/ui/components/table";
import { headerBarClass } from "@legion/ui/lib/header-styles";
import { type ReactNode, useEffect, useSyncExternalStore } from "react";

/** How long a page may take before its skeleton shows, so a quick one draws none. */
const SKELETON_DELAY_MS = 200;

/**
 * The one wait (ES4): it starts when the first skeleton of a navigation mounts and holds while any
 * skeleton of that navigation is drawn, so the route's fallback and the read's loading state that
 * replaces it wait 200 ms in all, not 200 ms each.
 */
const wait = {
  navigation: undefined as string | undefined,
  due: false,
  timer: undefined as ReturnType<typeof setTimeout> | undefined,
  holders: 0,
  listeners: new Set<() => void>(),
};

/** The navigation the address is on: the router's key for its history entry. */
function navigationKey(): string {
  const state: unknown = window.history.state;
  return typeof state === "object" && state !== null && "key" in state ? String(state.key) : "";
}

function hold(): () => void {
  const navigation = navigationKey();
  if (wait.navigation !== navigation) {
    clearTimeout(wait.timer);
    wait.navigation = navigation;
    wait.due = false;
    wait.timer = setTimeout(() => {
      wait.due = true;
      for (const listener of wait.listeners) listener();
    }, SKELETON_DELAY_MS);
  }
  wait.holders += 1;
  return () => {
    wait.holders -= 1;
    // A skeleton that replaces this one in the same commit keeps the wait.
    queueMicrotask(() => {
      if (wait.holders > 0) return;
      clearTimeout(wait.timer);
      wait.navigation = undefined;
      wait.due = false;
    });
  };
}

function subscribe(listener: () => void): () => void {
  wait.listeners.add(listener);
  return () => wait.listeners.delete(listener);
}

/** Whether a view that is still loading may draw its skeleton yet (rule ES4). */
export function useSkeletonDue(): boolean {
  useEffect(hold, []);
  return useSyncExternalStore(
    subscribe,
    () => wait.due,
    () => false
  );
}

/** The one skeleton (ES4): still `ListRow` skeleton rows of the list's line count, at the inset
 *  and in the list's 4 px block (GP3), under a still band when the list is `grouped`, so the rows
 *  land where they drew; after the one wait. */
export function SkeletonRows({
  label,
  lines = 1,
  rows = 8,
  grouped = false,
}: {
  label: string;
  lines?: 1 | 2;
  rows?: number;
  /** The list draws its rows under group headers. */
  grouped?: boolean;
}): ReactNode {
  if (!useSkeletonDue()) return null;
  return (
    <LoadingState label={label}>
      {grouped ? <GroupHeaderSkeleton /> : null}
      <div className="py-1">
        {Array.from({ length: rows }, (_, row) => (
          <ListRowSkeleton key={row} lines={lines} />
        ))}
      </div>
    </LoadingState>
  );
}

/** A table's skeleton (ES4): its head and still cells in each row, on the table's own edges, so
 *  the rows land where they drew; after the one wait. An empty heading is a column with none. */
export function TableSkeleton({
  label,
  headings,
  rows = 3,
}: {
  label: string;
  headings: readonly string[];
  rows?: number;
}): ReactNode {
  if (!useSkeletonDue()) return null;
  const columns = headings.map((heading, column) => ({ heading, column }));
  return (
    <LoadingState label={label}>
      <Table aria-hidden="true">
        <TableHeader>
          <TableRow>
            {columns.map(({ heading, column }) => (
              <TableHead key={column}>{heading}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: rows }, (_, row) => (
            <TableRow key={row}>
              {columns.map(({ heading, column }) => (
                <TableCell key={column}>
                  {heading === "" ? null : <Skeleton className="h-3 w-3/5" />}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </LoadingState>
  );
}

/** A page that is not an issue's while its code loads: the header's bar, flush where the page's
 *  real header draws, and on a list the skeleton rows of its `lines` under it (ES4). */
export function PageSkeleton({ label, lines }: { label: string; lines?: 1 | 2 }): ReactNode {
  return (
    <div aria-busy="true" className="flex min-h-0 flex-1 flex-col">
      <div className={headerBarClass}>
        <Skeleton className="h-3 w-24" />
      </div>
      {lines === undefined ? (
        <LoadingState label={label} />
      ) : (
        <SkeletonRows label={label} lines={lines} />
      )}
    </div>
  );
}

/** A record's page while it loads (ES4): its frame at once, and after the one wait its header's
 *  bar with a still breadcrumb and a still title. No rows and no lines: its body is not known. */
export function RecordSkeleton({ label }: { label: string }): ReactNode {
  const due = useSkeletonDue();
  return (
    <div aria-busy="true" className="flex min-h-0 flex-1 flex-col" data-slot="record-skeleton">
      <LoadingState label={label}>{due ? <RecordHeaderSkeleton /> : null}</LoadingState>
    </div>
  );
}

const PANE_LINES = ["w-4/5", "w-3/5", "w-2/3"];

/** A pane's body while it loads (ES4): three still lines after the one wait, never a sentence. */
export function PaneSkeleton({ label }: { label: string }): ReactNode {
  const due = useSkeletonDue();
  return (
    <LoadingState label={label}>
      {due ? (
        <div className="flex flex-col gap-2">
          {PANE_LINES.map((width) => (
            <Skeleton className={`h-3 ${width}`} key={width} />
          ))}
        </div>
      ) : null}
    </LoadingState>
  );
}

/** What shows while a page that is not an issue's or a list's loads, after the one wait. */
export function PageFallback(): ReactNode {
  return useSkeletonDue() ? <PageSkeleton label="Loading the page" /> : null;
}

/** What shows while a list of one-line rows loads, after the one wait. */
export function ListPageFallback(): ReactNode {
  return useSkeletonDue() ? <PageSkeleton label="Loading the page" lines={1} /> : null;
}

/** What shows while a list of two-line rows (the Inbox, Answered) loads, after the one wait. */
export function TwoLineListPageFallback(): ReactNode {
  return useSkeletonDue() ? <PageSkeleton label="Loading the page" lines={2} /> : null;
}
