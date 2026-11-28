import { ListRowSkeleton } from "@legion/ui/blocks/list-row-skeleton";
import { LoadingState } from "@legion/ui/blocks/states";
import { Skeleton } from "@legion/ui/components/skeleton";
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
 *  and in the list's 4 px block (GP3), so the rows land where they drew; after the one wait. */
export function SkeletonRows({
  label,
  lines = 1,
  rows = 8,
}: {
  label: string;
  lines?: 1 | 2;
  rows?: number;
}): ReactNode {
  if (!useSkeletonDue()) return null;
  return (
    <LoadingState label={label}>
      <div className="py-1">
        {Array.from({ length: rows }, (_, row) => (
          <ListRowSkeleton key={row} lines={lines} />
        ))}
      </div>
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

const READING_LINES = ["w-full", "w-11/12", "w-full", "w-4/5", "w-full", "w-2/3"];

/** A document while it loads (ES4): its frame, the header's bar and the reading column, at once,
 *  and still text lines in the column after the one wait; never a spinner. */
export function ReadingSkeleton({ label }: { label: string }): ReactNode {
  const due = useSkeletonDue();
  return (
    <div aria-busy="true" className="flex min-h-0 flex-1 flex-col" data-slot="reading-skeleton">
      <div className={headerBarClass}>{due ? <Skeleton className="h-3 w-40" /> : null}</div>
      <div className="flex min-h-0 flex-1 justify-center px-gutter py-6">
        <LoadingState label={label}>
          {due ? (
            <div className="mx-auto flex max-w-180 flex-col gap-3">
              {READING_LINES.map((width, line) => (
                // The lines are fixed and never reorder.
                <Skeleton className={`h-3 ${width}`} key={line} />
              ))}
            </div>
          ) : null}
        </LoadingState>
      </div>
    </div>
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
