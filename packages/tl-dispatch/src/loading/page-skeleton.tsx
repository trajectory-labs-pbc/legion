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
import { metricCardOutlineClass, metricColumnsClass } from "@legion/ui/lib/metric-styles";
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

/** What a page's skeleton draws while the page loads (ES4): a list's rows of one or two lines, a
 *  record's header, or a dashboard's card outlines. */
export type PageSkeletonKind = "list" | "two-line-list" | "record" | "dashboard";

/** A page that is not an issue's while its code loads: the header's bar, flush where the page's
 *  real header draws, and under it what its `kind` draws (ES4). A record is `RecordSkeleton`. */
export function PageSkeleton({
  label,
  kind,
}: {
  label: string;
  kind?: PageSkeletonKind;
}): ReactNode {
  if (kind === "record") return <RecordSkeleton label={label} />;
  return (
    <div aria-busy="true" className="flex min-h-0 flex-1 flex-col">
      <div className={headerBarClass}>
        <Skeleton className="h-3 w-24" />
      </div>
      {kind === undefined ? (
        <LoadingState label={label} />
      ) : kind === "dashboard" ? (
        <DashboardSkeleton label={label} />
      ) : (
        <SkeletonRows label={label} lines={kind === "list" ? 1 : 2} />
      )}
    </div>
  );
}

const DASHBOARD_CARDS = 6;

/** A dashboard's body while it loads (ES4): its cards' outlines in the metric grid's columns, in
 *  the body's gutter and block, after the one wait. No rows: a dashboard has none. The grid's
 *  classes, not `MetricGrid`, whose cards' parts would weigh on the entry. */
export function DashboardSkeleton({ label }: { label: string }): ReactNode {
  if (!useSkeletonDue()) return null;
  return (
    <LoadingState label={label}>
      {/* A container query reads the content box, so the padded body is the grid's container. */}
      <div className="@container px-gutter py-6">
        <div className={metricColumnsClass}>
          {Array.from({ length: DASHBOARD_CARDS }, (_, card) => (
            <div
              className={`h-28 ${metricCardOutlineClass}`}
              data-slot="metric-card-skeleton"
              key={card}
            />
          ))}
        </div>
      </div>
    </LoadingState>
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

/** What a route shows while its page's code loads: the page's skeleton, after the one wait. */
function fallbackOf(kind?: PageSkeletonKind): () => ReactNode {
  return function RouteFallback() {
    return useSkeletonDue() ? <PageSkeleton kind={kind} label="Loading the page" /> : null;
  };
}

/** What shows while a page with no skeleton kind loads: the header's bar alone. */
export const PageFallback = fallbackOf();

const KIND_FALLBACKS: Record<PageSkeletonKind, () => ReactNode> = {
  list: fallbackOf("list"),
  "two-line-list": fallbackOf("two-line-list"),
  record: fallbackOf("record"),
  dashboard: fallbackOf("dashboard"),
};

/** The route fallback of a page whose layout names this skeleton: one component for each kind. */
export function pageFallbackFor(kind?: PageSkeletonKind): () => ReactNode {
  return kind === undefined ? PageFallback : KIND_FALLBACKS[kind];
}
